import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import {
  check,
  file,
  git,
  makeRepo,
  newRepository,
  node,
  recorded,
  runner,
  sha256,
  statusOf,
  temp,
  verify,
  write,
} from './support/verify-fixture.mjs';

try {
  // Staleness: a derivedFrom file whose working-tree hash differs from the recorded one, or is missing, is reported with both hashes.
  const fresh = makeRepo('stale', [check('ok', node('-e', ''))], [recorded('tools/a.txt'), recorded('tools/b.txt')], {
    'tools/a.txt': 'one',
    'tools/b.txt': 'one',
  });
  const current = await verify(fresh.repo, '--base', fresh.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual([current.status, current.out.ok, current.out.stale], [0, true, []]);
  write(fresh.repo, 'tools/a.txt', 'two');
  rmSync(join(fresh.repo, 'tools/b.txt'));
  const stale = await verify(fresh.repo, '--base', fresh.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(stale.out.stale, [
    { path: 'tools/a.txt', recorded: sha256('one'), current: sha256('two') },
    { path: 'tools/b.txt', recorded: sha256('one'), current: null },
  ]);
  assert.deepEqual([stale.status, stale.out.ok, stale.out.code], [2, false, 'stale']);
  assert.equal(stale.out.results[0].status, 'passed', 'results still print when stale');
  const allowed = await verify(fresh.repo, '--base', fresh.head, '--tier', 'job', '--no-stamp', '--allow-stale');
  assert.deepEqual([allowed.status, allowed.out.ok, allowed.out.stale.length], [0, true, 2]);
  // --stale reports the verdict alone: no tier, no checks run.
  const verdict = await verify(fresh.repo, '--base', fresh.head, '--stale');
  assert.deepEqual(
    [verdict.status, verdict.out.code, verdict.out.stale.length, verdict.out.results],
    [2, 'stale', 2, []],
  );
  write(fresh.repo, 'tools/a.txt', 'one');
  write(fresh.repo, 'tools/b.txt', 'one');
  assert.deepEqual(
    [
      (await verify(fresh.repo, '--base', fresh.head, '--stale')).status,
      (await verify(fresh.repo, '--base', fresh.head, '--stale')).out.ok,
    ],
    [0, true],
  );
  // A manifest change whose refreshed file is committed is fresh: derivedFrom comes from the candidate, the checks from the base.
  write(fresh.repo, 'tools/a.txt', 'two');
  write(
    fresh.repo,
    '.factory/verification.json',
    file(
      [check('other', node('-e', 'process.exit(7)'))],
      [{ path: 'tools/a.txt', sha256: sha256('two') }, recorded('tools/b.txt')],
    ),
  );
  git(fresh.repo, 'add', '-A');
  git(fresh.repo, 'commit', '-qm', 'manifest changed and file refreshed');
  const refreshed = await verify(fresh.repo, '--base', fresh.head, '--stale');
  assert.deepEqual([refreshed.status, refreshed.out.ok, refreshed.out.stale], [0, true, []]);
  assert.deepEqual(
    statusOf((await verify(fresh.repo, '--base', fresh.head, '--tier', 'job', '--no-stamp')).out),
    { ok: 'passed' },
    'the checks still come from the base',
  );
  write(fresh.repo, 'tools/a.txt', 'three');
  assert.equal((await verify(fresh.repo, '--base', fresh.head, '--stale')).out.stale[0].path, 'tools/a.txt');
  write(fresh.repo, 'tools/a.txt', 'two');
  // A nested path with two-character segments is valid; the unreadable and non-canonical spellings are refused.
  const nested = makeRepo('nested', [check('ok', node('-e', ''))], [recorded('docs/en/x.md')], {
    'docs/en/x.md': 'one',
  });
  assert.deepEqual(
    [
      (await verify(nested.repo, '--base', nested.head, '--stale')).status,
      (await verify(nested.repo, '--base', nested.head, '--stale')).out.ok,
    ],
    [0, true],
  );
  const unreadable = makeRepo('unreadable', [check('ok', node('-e', ''))], [recorded('a\0b')]);
  assert.equal(
    (await verify(unreadable.repo, '--base', unreadable.head, '--stale')).out.code,
    'derivedfrom-unreadable',
  );
  for (const path of ['..\\x', 'docs\\..\\..\\x', './tools/a.txt', 'tools\\a.txt']) {
    const odd = makeRepo('odd', [check('ok', node('-e', ''))], [recorded(path)]);
    assert.equal((await verify(odd.repo, '--base', odd.head, '--stale')).out.code, 'verification-invalid', path);
    rmSync(odd.repo, { recursive: true, force: true });
  }
  // A derivedFrom path must stay inside the project.
  for (const path of ['../outside.txt', '/etc/passwd', 'C:/Windows/win.ini']) {
    const escaping = makeRepo('escape', [check('ok', node('-e', ''))], [recorded(path)]);
    assert.equal(
      (await verify(escaping.repo, '--base', escaping.head, '--stale')).out.code,
      'verification-invalid',
      path,
    );
    rmSync(escaping.repo, { recursive: true, force: true });
  }

  // Output is bounded to tails.
  const noisy = makeRepo('noisy', [check('noisy', node('-e', 'process.stdout.write("a".repeat(500000) + "END")'))]);
  const tail = (await verify(noisy.repo, '--base', noisy.head, '--tier', 'job', '--no-stamp')).out.results[0]
    .stdoutTail;
  assert.ok(tail.endsWith('END') && tail.length <= 4096, `tail length ${tail.length}`);

  // A missing or malformed file is refused with a code, never read as an empty check list.
  const bare = join(temp, 'bare');
  newRepository(bare);
  write(bare, '.factory/keep', 'x');
  git(bare, 'add', '-A');
  git(bare, 'commit', '-qm', 'no verification file');
  const bareHead = git(bare, 'rev-parse', 'HEAD');
  const missing = await verify(bare, '--base', bareHead, '--tier', 'job', '--no-stamp');
  assert.deepEqual([missing.status, missing.out.ok, missing.out.code], [1, false, 'verification-not-found']);
  for (const [label, text] of [
    ['not json', '{'],
    ['version', JSON.stringify({ schemaVersion: 2, derivedFrom: [], checks: [] })],
    ['argv as string', file([{ ...check('a', ['x']), argv: 'node -e 1' }])],
    ['empty argv', file([check('a', [])])],
    ['bad cost', file([check('a', ['x'], { cost: 'sometimes' })])],
    ['duplicate id', file([check('a', ['x']), check('a', ['y'])])],
    ['timeout', file([check('a', ['x'], { timeoutSeconds: 0 })])],
  ]) {
    write(bare, '.factory/verification.json', text);
    git(bare, 'add', '-A');
    git(bare, 'commit', '-qm', label);
    const refused = await verify(bare, '--base', git(bare, 'rev-parse', 'HEAD'), '--tier', 'job', '--no-stamp');
    assert.deepEqual([refused.status, refused.out.ok, refused.out.code], [1, false, 'verification-invalid'], label);
  }
  assert.equal((await verify(bare, '--tier', 'job')).out.code, 'base-not-found');
  const required = (await verify(bare, '--base', bareHead)).out;
  assert.equal(required.code, 'tier-required');
  assert.match(required.message, /--stale/u, 'the message lists every selector');
  // --table prints the approved checks as a Markdown table keyed by path class, from `covers` and `cost`.
  const table = makeRepo('table', [
    check('unit', node('-e', ''), { covers: ['tools/', 'tests/'] }),
    check('docs-lint', node('-e', ''), { covers: ['docs/', 'README.md'] }),
    check('pack', node('-e', ''), { covers: ['.github/', 'package.json'], cost: 'initiative' }),
    check('e2e-run', node('-e', ''), { covers: ['tests/e2e/'], cost: 'ci' }),
  ]);
  const printed = spawnSync(process.execPath, [runner, '--project', table.repo, '--base', table.head, '--table'], {
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.equal(printed.status, 0, printed.stdout);
  // A relative --project resolves against the working directory, like the absolute path: `.` from the repository, and its name from its parent.
  for (const [relative, cwd] of [
    ['.', table.repo],
    [basename(table.repo), dirname(table.repo)],
  ]) {
    const fromCwd = spawnSync(process.execPath, [runner, '--project', relative, '--base', table.head, '--table'], {
      cwd,
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.deepEqual([fromCwd.status, fromCwd.stdout], [0, printed.stdout], relative);
  }
  // A repeated value flag is refused, so a later --project cannot hide a missing or refused earlier one.
  const repeated = spawnSync(
    process.execPath,
    [runner, '--project', '--stale', '--project', '.', '--base', table.head, '--table'],
    { cwd: table.repo, encoding: 'utf8', timeout: 60000 },
  );
  assert.deepEqual([repeated.status, JSON.parse(repeated.stdout).code], [1, 'invalid-arguments']);
  // An empty value, a flag taken as the value and a Windows drive-relative path are refused.
  for (const value of ['', '--stale', 'D:repo']) {
    const refused = spawnSync(process.execPath, [runner, '--project', value, '--base', table.head, '--table'], {
      cwd: table.repo,
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.deepEqual([refused.status, JSON.parse(refused.stdout).code], [1, 'invalid-project'], value);
  }
  const rows = Object.fromEntries(
    printed.stdout
      .split('\n')
      .filter((line) => line.startsWith('| ') && !line.startsWith('| Path class') && !line.startsWith('| ---'))
      .map((line) => {
        const [pathClass, checks] = line
          .split('|')
          .slice(1)
          .map((cell) => cell.trim());
        return [pathClass, checks];
      }),
  );
  assert.equal(rows.code, 'unit (job)');
  assert.equal(rows.tests, 'unit (job)', 'a cover path counts for its first matching class only');
  assert.equal(rows['E2E harness'], 'e2e-run (ci)');
  assert.equal(rows['packaging or CI'], 'pack (initiative)');
  assert.equal(rows['docs or records only'], 'docs-lint (job)');
  assert.equal(
    rows['initiative close'],
    'unit (job), docs-lint (job), pack (initiative), e2e-run (ci)',
    'the close suite includes ci-cost checks such as E2E',
  );
  assert.equal(
    (await verify(bare, '--base', git(bare, 'rev-parse', 'HEAD'), '--table')).out.code,
    'verification-invalid',
    'the last bare commit holds a malformed file',
  );

  console.log('PASS isswf-verify staleness, bounded output, malformed files and the table');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
