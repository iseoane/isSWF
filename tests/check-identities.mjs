import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cloneRepository, gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? '.');
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-identities-')));
const repository = join(root, 'repository');
const allowed = 'inaki.seoane@gmail.com';
const allowedNoreply = '93334778+iseoane@users.noreply.github.com';
const webMerge = 'noreply@github.com';
const outsider = 'outsider@example.com';
const env = { PATH: process.env.PATH, HOME: root, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const run = (command, args, options = {}) => spawnSync(command, args, { encoding: 'utf8', timeout: 30000, ...options });

function git(...args) {
  const result = run('git', gitFixtureArgs(args), { cwd: repository, env });
  assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
}

// Author and committer are set independently, so each of the two rules can be exercised on its own.
function commit(message, { author = allowed, committer = author } = {}) {
  const result = run(
    'git',
    gitFixtureArgs([
      '-c',
      'user.name=Fixture',
      '-c',
      `user.email=${author}`,
      '-c',
      'commit.gpgsign=false',
      'commit',
      '--allow-empty',
      '-q',
      '-m',
      message,
    ]),
    { cwd: repository, env: { ...env, GIT_COMMITTER_EMAIL: committer } },
  );
  assert.equal(result.status, 0, result.stderr);
  return git('rev-parse', 'HEAD');
}

const check = (...args) =>
  run(process.execPath, [join(source, 'tools/check-identities.mjs'), ...args], { cwd: repository, env });

function expectAllowed(range) {
  const result = check(range);
  assert.equal(result.status, 0, `${range} must be accepted:\n${result.stderr}`);
}

function expectRefused(range, pattern) {
  const result = check(range);
  assert.equal(result.status, 1, `${range} must be refused:\n${result.stdout}${result.stderr}`);
  assert.match(result.stderr, pattern);
}

try {
  await mkdir(repository);
  initRepository(repository);
  const base = commit('Base');
  // Each case starts a branch at the base, so its range holds only the commits it names.
  const branch = (name, message, options) => {
    git('checkout', '-q', '-B', name, base);
    const sha = commit(message, options);
    return { range: `${base}..${sha}`, sha };
  };

  const allowedCommit = branch('allowed', 'Allowed author');
  expectAllowed(allowedCommit.range);
  expectAllowed(branch('second-allowed', 'Second allowed address', { author: allowedNoreply }).range);

  const outsiderAuthor = branch('outsider-author', 'Outsider author', { author: outsider });
  expectRefused(outsiderAuthor.range, /outsider@example\.com/u);
  const outsiderCommitter = branch('outsider-committer', 'Outsider committer', { committer: outsider });
  expectRefused(outsiderCommitter.range, /outsider@example\.com/u);
  expectRefused(
    branch('outsider-trailer', 'Trailer\n\nCo-Authored-By: Outsider <outsider@example.com>').range,
    /outsider@example\.com/u,
  );
  expectRefused(
    branch('outsider-sign-off', 'Sign-off\n\nSigned-off-by: Outsider <outsider@example.com>').range,
    /outsider@example\.com/u,
  );

  // GitHub's web-merge address may commit, but it may not author or sign off.
  expectAllowed(branch('web-merge', 'Web merge', { committer: webMerge }).range);
  expectRefused(branch('web-merge-author', 'Web merge author', { author: webMerge }).range, /noreply@github\.com/u);
  expectRefused(
    branch('web-merge-trailer', 'Web merge trailer\n\nCo-Authored-By: GitHub <noreply@github.com>').range,
    /noreply@github\.com/u,
  );

  // An annotated tag whose tagger is disallowed is refused in the range holding its commit.
  const tagged = branch('tagger', 'Tag target');
  const tag = run(
    'git',
    gitFixtureArgs([
      '-c',
      'user.name=Fixture',
      '-c',
      `user.email=${allowed}`,
      '-c',
      'commit.gpgsign=false',
      'tag',
      '-a',
      '-m',
      'Outsider tag',
      'outsider-tag',
      tagged.sha,
    ]),
    { cwd: repository, env: { ...env, GIT_COMMITTER_EMAIL: outsider } },
  );
  assert.equal(tag.status, 0, tag.stderr);
  expectRefused(tagged.range, /outsider@example\.com/u);
  git('tag', '-d', 'outsider-tag');

  // The login check reads the same allowlist.
  assert.equal(check('--login', 'iseoane').status, 0);
  // The allowlist is the state directory's allowed-identities.json; the legacy .github/allowed-identities.json is never read.
  const checkerIn = async (directory, files) => {
    await rm(directory, { recursive: true, force: true });
    await mkdir(join(directory, 'tools'), { recursive: true });
    for (const name of ['tools/check-identities.mjs', 'tools/project-state.mjs'])
      await cp(join(source, name), join(directory, name));
    for (const [name, content] of Object.entries(files)) {
      await mkdir(dirname(join(directory, name)), { recursive: true });
      await writeFile(join(directory, name), typeof content === 'string' ? content : JSON.stringify(content));
    }
    return run(process.execPath, [join(directory, 'tools/check-identities.mjs'), '--login', 'iseoane'], {
      cwd: directory,
      env,
    });
  };
  const located = join(root, 'located');
  const allowing = { emails: [allowed], committerOnlyEmails: [], logins: ['iseoane'] };
  const refusing = { emails: [allowed], committerOnlyEmails: [], logins: [] };
  const stateOnly = await checkerIn(located, { '.factory/allowed-identities.json': allowing });
  assert.equal(stateOnly.status, 0, stateOnly.stderr);
  const both = await checkerIn(located, {
    '.factory/allowed-identities.json': allowing,
    '.github/allowed-identities.json': refusing,
  });
  assert.equal(both.status, 0, `only the state directory's allowlist is read:\n${both.stderr}`);
  const isswfState = await checkerIn(located, { '.isswf/allowed-identities.json': refusing });
  assert.equal(isswfState.status, 1, isswfState.stderr);
  // A project that still keeps an isSWF allowlist at the legacy path is told to move it; the check cannot run until it does.
  const legacy = await checkerIn(located, {
    '.factory/initiatives/.keep': '',
    '.github/allowed-identities.json': allowing,
  });
  assert.equal(legacy.status, 3, legacy.stderr);
  assert.match(legacy.stderr, /move \.github\/allowed-identities\.json to \.factory\/allowed-identities\.json/u);
  // A legacy file that does not parse could be a damaged isSWF allowlist: the check is broken (status 3), not disabled. Valid JSON of another schema is the project's own.
  const damaged = await checkerIn(located, {
    '.factory/initiatives/.keep': '',
    '.github/allowed-identities.json': '{ not json',
  });
  assert.equal(damaged.status, 3, damaged.stderr);
  assert.match(damaged.stderr, /\.github\/allowed-identities\.json/u);
  const projectOwn = await checkerIn(located, {
    '.factory/initiatives/.keep': '',
    '.github/allowed-identities.json': { authorEmails: [allowed] },
  });
  assert.doesNotMatch(projectOwn.stderr, /move \.github|not valid JSON/u, projectOwn.stderr);
  const migrated = await checkerIn(located, {
    '.factory/allowed-identities.json': allowing,
    '.github/allowed-identities.json': '{ not json',
  });
  assert.equal(migrated.status, 0, `a migrated project's broken legacy file is not read:\n${migrated.stderr}`);

  // An allowlist that cannot be read is a broken check (status 3), never a refusal (status 1) that would close a pull request.
  const broken = join(root, 'broken');
  const brokenLogin = await checkerIn(broken, { '.factory/allowed-identities.json': '{ not json' });
  assert.equal(brokenLogin.status, 3, brokenLogin.stderr);
  assert.match(brokenLogin.stderr, /allowed-identities\.json/u);
  // An allowlist of another schema is unreadable too, and the message names the key.
  for (const [content, key] of [
    [{ allowed: [] }, 'emails'],
    [{ emails: [], committerOnlyEmails: 'noreply@github.com', logins: [] }, 'committerOnlyEmails'],
    [{ emails: [], committerOnlyEmails: [], logins: ['iseoane', 7] }, 'logins'],
  ]) {
    await writeFile(join(broken, '.factory/allowed-identities.json'), JSON.stringify(content));
    const foreign = run(process.execPath, [join(broken, 'tools/check-identities.mjs'), '--login', 'iseoane'], {
      cwd: broken,
      env,
    });
    assert.equal(foreign.status, 3, foreign.stderr);
    assert.match(foreign.stderr, new RegExp(`"${key}" must be an array of strings`, 'u'));
  }
  const refusedLogin = check('--login', 'someone-else');
  assert.equal(refusedLogin.status, 1, 'an unknown login is refused');
  assert.match(refusedLogin.stderr, /someone-else/u);

  // The workflow's own step runs here on a clone, as for a push, so the range it chooses is the one tested.
  const workflows = join(source, '.github/workflows');
  const identities = (await readFile(join(workflows, 'identities.yml'), 'utf8')).replaceAll('\r\n', '\n');
  assert.doesNotMatch(identities, /^\s*paths(?:-ignore)?:/mu, 'a push that only changes records is checked too');
  // Two jobs with the name of a required check would leave the ruleset reading either one.
  const guardJobs = [];
  for (const name of await readdir(workflows))
    if (/^ {4}name: Identity guard\r?$/mu.test(await readFile(join(workflows, name), 'utf8'))) guardJobs.push(name);
  assert.deepEqual(guardJobs, ['identities.yml']);
  if (process.platform !== 'win32') {
    const step = identities
      .split(/^ {8}run: \|\n/mu)[1]
      .replaceAll('${{ github.event.repository.default_branch }}', 'main');
    const replaced = branch('replaced', 'Replaced by a force push').sha;
    git('checkout', '-q', '-B', 'on-a-release', outsiderAuthor.sha);
    git('tag', 'release', outsiderAuthor.sha);
    const onRelease = commit('After a release');
    git('branch', '-q', '-D', 'replaced');
    const clone = join(root, 'clone');
    // `--no-local` leaves out the commits that no branch holds, as a checkout from GitHub does.
    cloneRepository(repository, clone, ['--no-local'], { env });
    await mkdir(join(clone, 'tools'));
    await mkdir(join(clone, '.factory'));
    for (const name of ['tools/check-identities.mjs', 'tools/project-state.mjs', '.factory/allowed-identities.json'])
      await cp(join(source, name), join(clone, name));
    const pushed = (before, after) => {
      const result = run('bash', ['-c', step], {
        cwd: clone,
        env: { ...env, EVENT_NAME: 'push', BEFORE_SHA: before, AFTER_SHA: after },
      });
      return { status: result.status, output: result.stdout + result.stderr };
    };
    const ordinary = pushed(base, outsiderAuthor.sha);
    assert.equal(ordinary.status, 1, ordinary.output);
    assert.match(ordinary.output, /outsider@example\.com/u);
    const held = run('git', ['cat-file', '-e', `${replaced}^{commit}`], { cwd: clone, env });
    assert.notEqual(held.status, 0, 'the clone must not hold the replaced commit');
    const forced = pushed(replaced, outsiderAuthor.sha);
    assert.equal(forced.status, 1, forced.output);
    assert.match(forced.output, /outsider@example\.com/u);
    assert.doesNotMatch(forced.output, /::warning::/u, 'the remote still serves the replaced commit');
    const gone = 'e'.repeat(40);
    const unserved = pushed(gone, outsiderCommitter.sha);
    assert.equal(unserved.status, 1, unserved.output);
    assert.match(unserved.output, /::warning::The previous commit e{40} is gone/u);
    assert.match(unserved.output, /outsider@example\.com/u);
    const released = pushed(gone, onRelease);
    assert.equal(released.status, 0, `the commits a tag holds are not checked again:\n${released.output}`);
    git('tag', '-d', 'release');
  }

  // Hook files stay out of the release package.
  const { packagedFileSet } = await import(pathToFileURL(join(source, 'tools/factory-package.mjs')).href);
  assert.deepEqual(packagedFileSet(['.githooks/pre-commit', '.githooks/pre-push', 'tools/check-identities.mjs']), [
    'tools/check-identities.mjs',
  ]);

  // Outside a Git work tree the installer changes nothing, as under npm pack or an installed package.
  const outside = join(root, 'outside');
  await mkdir(outside);
  const noop = run(process.execPath, [join(source, 'tools/install-identity-hooks.mjs')], { cwd: outside, env });
  assert.equal(noop.status, 0, noop.stderr);
  assert.deepEqual(await readFile(join(outside, 'package.json')).catch(() => 'absent'), 'absent');
  assert.equal(existsSync(join(outside, '.git')), false);

  // The hooks read the guard and the allowlist from the repository they run in.
  await mkdir(join(repository, 'tools'));
  await mkdir(join(repository, '.factory'));
  for (const name of ['tools/check-identities.mjs', 'tools/project-state.mjs'])
    await cp(join(source, name), join(repository, name));
  await cp(join(source, '.factory/allowed-identities.json'), join(repository, '.factory/allowed-identities.json'));
  const installed = run(process.execPath, [join(source, 'tools/install-identity-hooks.mjs')], { cwd: repository, env });
  assert.equal(installed.status, 0, installed.stderr);
  const hooksDirectory = resolve(repository, git('rev-parse', '--git-path', 'hooks'));
  for (const name of ['pre-commit', 'pre-push']) {
    assert.equal(
      await readFile(join(hooksDirectory, name), 'utf8'),
      await readFile(join(source, '.githooks', name), 'utf8'),
      `${name} is installed from its tracked source`,
    );
  }

  const preCommit = (overrides) =>
    run(process.execPath, [join(hooksDirectory, 'pre-commit')], { cwd: repository, env: { ...env, ...overrides } });
  git('config', 'user.email', outsider);
  const configuredRefusal = preCommit({});
  assert.equal(configuredRefusal.status, 1, 'the configured user.email is checked');
  assert.match(configuredRefusal.stderr, /outsider@example\.com/u);
  const overrideRefusal = preCommit({ GIT_AUTHOR_EMAIL: outsider, GIT_COMMITTER_EMAIL: allowed });
  assert.equal(overrideRefusal.status, 1, 'the GIT_AUTHOR_EMAIL override is checked');
  assert.match(overrideRefusal.stderr, /outsider@example\.com/u);
  assert.equal(
    preCommit({ GIT_AUTHOR_EMAIL: allowed, GIT_COMMITTER_EMAIL: allowed }).status,
    0,
    'the overrides replace the configured address',
  );
  git('config', 'user.email', allowed);
  assert.equal(preCommit({}).status, 0, 'an allowed configured address is accepted');

  const prePush = (refs) =>
    run(process.execPath, [join(hooksDirectory, 'pre-push')], { cwd: repository, env, input: refs });
  const refusedPush = prePush(`refs/heads/main ${outsiderAuthor.sha} refs/heads/main ${base}\n`);
  assert.equal(refusedPush.status, 1, 'the pushed range is checked');
  assert.match(refusedPush.stderr, /outsider@example\.com/u);
  assert.equal(
    prePush(`refs/heads/main ${allowedCommit.sha} refs/heads/main ${base}\n`).status,
    0,
    'an allowed pushed range is accepted',
  );
  // A remote tip this clone lacks (a rewritten remote) still checks the pushed commits instead of crashing.
  const unknownRemote = prePush(`refs/heads/main ${outsiderAuthor.sha} refs/heads/main ${'f'.repeat(40)}\n`);
  assert.equal(unknownRemote.status, 1, unknownRemote.stderr);
  assert.match(unknownRemote.stderr, /outsider@example\.com/u);

  // A hook the installer did not write is kept instead of being overwritten.
  const preserved = join(root, 'preserved');
  await mkdir(preserved);
  initRepository(preserved);
  const preservedHooks = resolve(preserved, '.git/hooks');
  const foreign = '#!/bin/sh\nexit 0\n';
  await writeFile(join(preservedHooks, 'pre-commit'), foreign);
  const preservedInstall = run(process.execPath, [join(source, 'tools/install-identity-hooks.mjs')], {
    cwd: preserved,
    env,
  });
  assert.equal(preservedInstall.status, 0, preservedInstall.stderr);
  assert.equal(
    await readFile(join(preservedHooks, 'pre-commit'), 'utf8'),
    foreign,
    'an existing pre-commit hook is kept',
  );
  assert.equal(existsSync(join(preservedHooks, 'pre-push')), true, 'the other hook is still installed');

  // The hooks are shared by every worktree of a clone: a checkout without the checker skips the check instead of refusing.
  for (const name of ['pre-commit', 'pre-push']) {
    const skipped = run(process.execPath, [join(hooksDirectory, name)], { cwd: preserved, env, input: '' });
    assert.equal(skipped.status, 0, `${name} in a checkout without the checker:\n${skipped.stderr}`);
    assert.match(skipped.stderr, /skipped/u);
  }

  // A core.hooksPath directory may serve other repositories, so the installer leaves it alone.
  const shared = join(root, 'shared-hooks');
  await mkdir(shared);
  const pathed = join(root, 'pathed');
  await mkdir(pathed);
  initRepository(pathed);
  assert.equal(run('git', ['config', 'core.hooksPath', shared], { cwd: pathed, env }).status, 0);
  const pathedInstall = run(process.execPath, [join(source, 'tools/install-identity-hooks.mjs')], { cwd: pathed, env });
  assert.equal(pathedInstall.status, 0, pathedInstall.stderr);
  assert.match(pathedInstall.stderr, /core\.hooksPath/u);
  assert.equal(existsSync(join(shared, 'pre-commit')), false, 'nothing is written into a core.hooksPath directory');
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
console.log('check-identities: PASS');
