import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkVerificationCommit } = await import(
  pathToFileURL(join(source, 'tools/isswf-verification-guard-core.mjs'))
);

const temp = realpathSync(mkdtempSync(join(tmpdir(), 'isswf-verification-guard-')));
const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const git = async (argv, cwd) => {
  try {
    return {
      exitCode: 0,
      stdout: execFileSync('git', argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
    };
  } catch (error) {
    return { exitCode: error.status ?? 1, stdout: String(error.stdout ?? '') };
  }
};
const write = (repo, path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
// The manifest records the hash of `tools/check.mjs` holding `text`; `state` only makes two manifests differ.
const manifest = (state, text = 'one') =>
  `${JSON.stringify({ schemaVersion: 1, derivedFrom: [{ path: 'tools/check.mjs', sha256: createHash('sha256').update(text).digest('hex') }], checks: [], state }, null, 2)}\n`;
const read = async (path) => readFileSync(path, 'utf8');
const start = (name, state) => {
  const repo = join(temp, name);
  mkdirSync(repo, { recursive: true });
  initRepository(repo, ['-b', 'main']);
  run(repo, 'config', 'user.email', 't@example.invalid');
  run(repo, 'config', 'user.name', 'T');
  write(repo, 'tools/check.mjs', 'one');
  write(repo, 'tools/other.mjs', 'one');
  if (state) write(repo, `${state}/verification.json`, manifest(state));
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'start');
  return repo;
};
try {
  for (const state of ['.factory', '.isswf']) {
    const repo = start(`repo${state}`, state);
    const check = (command) => checkVerificationCommit({ command, cwd: repo, git, read });

    // A staged change to a derivedFrom path without the manifest is refused, naming the manifest and the refresh.
    write(repo, 'tools/check.mjs', 'two');
    run(repo, 'add', '-A');
    const refused = await check('git commit -m change');
    assert.match(refused.deny ?? '', /verification commit guard/u);
    assert.match(refused.deny, new RegExp(`${state}/verification\.json`, 'u'));
    assert.match(refused.deny, /tools\/check\.mjs/u);
    assert.match(refused.deny, /isswf-verify/u);
    // Staging the manifest with a hash that is still stale is refused, naming the path and the fix.
    for (const message of ['"fix \\"x\\" bug"', '"Revert \\"add x\\""'])
      assert.equal(
        (await check(`git commit -m ${message}`)).deny?.split('is stale').length,
        2,
        `a stale index is refused once with ${message}`,
      );
    // A commit that only the PowerShell reading finds is still judged.
    assert.ok((await check('cd "tools\\" ; git commit -m "x"')).deny, 'a commit after a path that ends in a backslash');
    write(repo, `${state}/verification.json`, manifest('unrefreshed'));
    run(repo, 'add', '-A');
    const stale = await check('git commit -m unrefreshed');
    assert.match(stale.deny ?? '', /tools\/check\.mjs/u);
    assert.match(stale.deny, /recompute/iu);
    // Recomputing the hash lets the commit through.
    write(repo, `${state}/verification.json`, manifest('refreshed', 'two'));
    run(repo, 'add', '-A');
    assert.equal((await check('git commit -m refreshed')).deny, undefined);
    run(repo, 'commit', '-qm', 'refreshed');

    // A path outside derivedFrom is allowed, and only the index counts without -a.
    write(repo, 'tools/other.mjs', 'two');
    run(repo, 'add', '-A');
    assert.equal((await check('git commit -m other')).deny, undefined);
    run(repo, 'commit', '-qm', 'other');
    write(repo, 'tools/check.mjs', 'three');
    assert.equal((await check('git commit -m unstaged')).deny, undefined, 'an unstaged change is not committed');
    // With -a, a pathspec or a chained add, the working tree is what the commit records.
    assert.ok((await check('git commit -am all')).deny, '-a commits the working tree');
    assert.ok((await check('git commit -m path tools/check.mjs')).deny, 'a pathspec commits the working tree');
    assert.ok((await check('git add -A && git commit -m chained')).deny, 'a chained add commits the working tree');
    // Escaped quotes in a message are read both ways, and neither reading makes the commit record the working tree or a later add.
    for (const message of ['"fix \\"x\\" bug"', '"Revert \\"add x\\""']) {
      assert.equal((await check(`git commit -m ${message}`)).deny, undefined, `only the index counts for ${message}`);
      assert.equal(
        (await check(`git commit -m ${message} && git add -A`)).deny,
        undefined,
        `an add after the commit does not count for ${message}`,
      );
      assert.ok((await check(`git commit -a -m ${message}`)).deny, `-a still commits the working tree with ${message}`);
    }
    // A deleted derivedFrom path changes what the manifest derives from.
    run(repo, 'checkout', '-q', '--', 'tools/check.mjs');
    run(repo, 'rm', '-q', 'tools/check.mjs');
    assert.ok((await check('git commit -m removed')).deny, 'deleting a derivedFrom file is a change');
    run(repo, 'reset', '-q', '--hard');

    // Not a commit, or a git fault: allowed.
    write(repo, 'tools/check.mjs', 'four');
    run(repo, 'add', '-A');
    assert.equal((await check('git status')).deny, undefined);
    assert.equal(
      (
        await checkVerificationCommit({
          command: 'git commit -m x',
          cwd: repo,
          git: async () => {
            throw Error('no git');
          },
          read,
        })
      ).deny,
      undefined,
    );
  }

  // No verification file at HEAD means allow, and an unreadable one fails open.
  const bare = start('bare', undefined);
  write(bare, 'tools/check.mjs', 'two');
  run(bare, 'add', '-A');
  assert.equal((await checkVerificationCommit({ command: 'git commit -m x', cwd: bare, git, read })).deny, undefined);
  const broken = start('broken', '.factory');
  write(broken, '.factory/verification.json', '{');
  run(broken, 'add', '-A');
  run(broken, 'commit', '-qm', 'broken manifest');
  write(broken, 'tools/check.mjs', 'two');
  run(broken, 'add', '-A');
  assert.equal((await checkVerificationCommit({ command: 'git commit -m x', cwd: broken, git, read })).deny, undefined);
  // Checkout converts line endings (Windows autocrlf), so the commit records what isswf-verify hashes from the working tree.
  const eol = start('eol', '.factory');
  run(eol, 'config', 'core.autocrlf', 'true');
  write(eol, 'tools/check.mjs', 'a\r\nb\r\n');
  write(eol, '.factory/verification.json', manifest('eol', 'a\r\nb\r\n'));
  run(eol, 'add', '-A');
  assert.equal(
    (await checkVerificationCommit({ command: 'git commit -m x', cwd: eol, git, read })).deny,
    undefined,
    'a fresh hash of the checkout bytes is allowed',
  );
  write(eol, '.factory/verification.json', manifest('eol2', 'a\nb\n'));
  run(eol, 'add', '-A');
  assert.ok(
    (await checkVerificationCommit({ command: 'git commit -m x', cwd: eol, git, read })).deny,
    'a stale hash is refused',
  );
  // A working-tree file that holds LF under autocrlf is hashed as isswf-verify does, whatever the commit mode.
  const lf = start('lf', '.factory');
  run(lf, 'config', 'core.autocrlf', 'true');
  write(lf, 'tools/check.mjs', 'a\nb\n');
  write(lf, '.factory/verification.json', manifest('lf', 'a\nb\n'));
  run(lf, 'add', '-A');
  for (const command of ['git commit -m x', 'git commit -a -m x']) {
    assert.equal(
      (await checkVerificationCommit({ command, cwd: lf, git, read })).deny,
      undefined,
      `${command} allows the hash isswf-verify reports`,
    );
  }
  // A failed read of the source is a fault, not a deleted source: the guard fails open.
  const faulty = async (argv, cwd) =>
    ['cat-file', 'hash-object'].includes(argv[0]) && argv.at(-1).endsWith('tools/check.mjs')
      ? { exitCode: 128, stdout: '' }
      : git(argv, cwd);
  assert.equal(
    (await checkVerificationCommit({ command: 'git commit -m x', cwd: eol, git: faulty, read })).deny,
    undefined,
  );
  console.log('PASS verification commit guard');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
