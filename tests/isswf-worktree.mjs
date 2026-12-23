import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, posix, resolve, win32 } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { prepareWorktree } from '../tools/isswf-worktree-core.mjs';

const source = resolve(process.argv[2] ?? '.');
const cli = join(source, 'tools/isswf-worktree.mjs');
const root = await mkdtemp(join(tmpdir(), 'isswf-worktree-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const project = join(root, 'project');
const git = (...args) => {
  const result = spawnSync('git', ['-C', project, ...args], { encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
await mkdir(project);
initRepository(project, ['-b', 'main']);
git('config', 'user.email', 't@example.invalid');
git('config', 'user.name', 'T');
await writeFile(join(project, 'source.txt'), 'baseline\n');
git('add', '.');
git('commit', '-qm', 'baseline');
const base = git('rev-parse', 'HEAD');
const worktreeRoot = join(root, 'worktrees');
await mkdir(worktreeRoot);

const cliResult = (...args) => {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
  assert.equal(result.error, undefined);
  return { status: result.status, out: JSON.parse(result.stdout) };
};

// Success: the worktree exists at the path on the new branch at the base, and one JSON object reports it.
const success = cliResult(
  'prepare',
  '--project',
  project,
  '--branch',
  'worker-one',
  '--path',
  join(worktreeRoot, 'worker-one'),
  '--base',
  base,
);
assert.equal(success.status, 0, JSON.stringify(success.out));
assert.equal(success.out.ok, true);
assert.equal(success.out.branch, 'worker-one');
assert.equal(success.out.base, base);
assert.equal(git('rev-parse', '--verify', 'refs/heads/worker-one^{commit}'), base, 'the branch exists at the base');
assert.match(git('worktree', 'list', '--porcelain'), /worker-one/u, 'the created worktree is registered');
assert.equal(
  spawnSync('git', ['-C', join(worktreeRoot, 'worker-one'), 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
  base,
);
assert.deepEqual(
  success.out.installs,
  [
    { owner: 'isSWF', name: 'tooling/quality', status: 'not-applicable' },
    { owner: 'isSWF', name: 'tooling/host-tests', status: 'not-applicable' },
  ],
  'a project without the locked prefixes reports each install as not-applicable',
);

// An existing destination is refused before anything is created: the branch and the worktree stay absent.
const existingPath = cliResult(
  'prepare',
  '--project',
  project,
  '--branch',
  'worker-two',
  '--path',
  join(worktreeRoot, 'worker-one'),
  '--base',
  base,
);
assert.equal(existingPath.status, 1);
assert.equal(existingPath.out.ok, false);
assert.equal(existingPath.out.code, 'path-exists');
assert.equal(git('branch', '--list', 'worker-two'), '', 'an existing path refuses before the branch is created');
assert.doesNotMatch(
  git('worktree', 'list', '--porcelain'),
  /worker-two/u,
  'an existing path refuses before the worktree is created',
);

// An existing branch is refused the same way.
git('branch', 'worker-three');
const existingBranch = cliResult(
  'prepare',
  '--project',
  project,
  '--branch',
  'worker-three',
  '--path',
  join(worktreeRoot, 'worker-three'),
  '--base',
  base,
);
assert.equal(existingBranch.status, 1);
assert.equal(existingBranch.out.code, 'branch-exists');
assert.doesNotMatch(git('worktree', 'list', '--porcelain'), /worker-three/u);

// A base that resolves to no commit is refused.
const badBase = cliResult(
  'prepare',
  '--project',
  project,
  '--branch',
  'worker-four',
  '--path',
  join(worktreeRoot, 'worker-four'),
  '--base',
  'deadbeef',
);
assert.equal(badBase.status, 1);
assert.equal(badBase.out.code, 'base-not-found');

// With --initiative the base must be the tip of the initiative branch: the remote-tracking ref (where isswf-integrate
// pushes), unless the local ref is its descendant, in which case the local ref wins; with no remote-tracking ref, the local one. Git is real here and nothing is fetched.
await writeFile(join(project, 'source.txt'), 'second\n');
git('commit', '-qam', 'second');
const tip = git('rev-parse', 'HEAD');
git('branch', 'initiative/I1', tip);
const prepareInitiative = (branch, baseSha, ...extra) =>
  cliResult(
    'prepare',
    '--project',
    project,
    '--branch',
    branch,
    '--path',
    join(worktreeRoot, branch),
    '--base',
    baseSha,
    ...extra,
  );
const nothingCreated = (branch) => {
  assert.equal(git('branch', '--list', branch), '', `${branch} is not created`);
  assert.doesNotMatch(git('worktree', 'list', '--porcelain'), new RegExp(branch, 'u'), `${branch} has no worktree`);
};

const atTip = prepareInitiative('init-ok', tip, '--initiative', 'I1');
assert.equal(atTip.status, 0, JSON.stringify(atTip.out));
assert.deepEqual(
  atTip.out.initiative,
  { ref: 'refs/heads/initiative/I1', tip },
  'the result names the ref and tip compared against',
);

const stale = prepareInitiative('init-stale', base, '--initiative', 'I1');
assert.equal(stale.status, 1);
assert.equal(stale.out.code, 'base-not-initiative-tip');
for (const text of [base, tip, 'refs/heads/initiative/I1'])
  assert.ok(stale.out.message.includes(text), `the refusal names ${text}`);
nothingCreated('init-stale');

const missing = prepareInitiative('init-missing', tip, '--initiative', 'I9');
assert.equal(missing.status, 1);
assert.equal(missing.out.code, 'initiative-branch-not-found');
nothingCreated('init-missing');

const allowed = prepareInitiative(
  'init-allowed',
  base,
  '--initiative',
  'I1',
  '--allow-base',
  'resume from the first commit',
);
assert.equal(allowed.status, 0, JSON.stringify(allowed.out));
assert.equal(allowed.out.allowBase, 'resume from the first commit', 'the reason is reported');
assert.equal(allowed.out.base, base);

const emptyReason = prepareInitiative('init-empty', base, '--initiative', 'I1', '--allow-base', '  ');
assert.equal(emptyReason.status, 1);
assert.equal(emptyReason.out.code, 'usage');
nothingCreated('init-empty');

// The remote-tracking ref wins over a stale local ref.
await writeFile(join(project, 'source.txt'), 'third\n');
git('commit', '-qam', 'third');
const remoteTip = git('rev-parse', 'HEAD');
git('update-ref', 'refs/remotes/origin/initiative/I1', remoteTip);
const remoteWins = prepareInitiative('init-remote', remoteTip, '--initiative', 'I1');
assert.equal(remoteWins.status, 0, JSON.stringify(remoteWins.out));
assert.equal(remoteWins.out.initiative.ref, 'refs/remotes/origin/initiative/I1');
assert.equal(remoteWins.out.initiative.tip, remoteTip);
assert.equal(remoteWins.out.initiative.staleLocal, tip, 'a differing local ref is reported');
const staleLocalBase = prepareInitiative('init-local', tip, '--initiative', 'I1');
assert.equal(staleLocalBase.out.code, 'base-not-initiative-tip');
nothingCreated('init-local');

// A local ref ahead of the remote-tracking one is the tip: it is the newer base and is accepted, and the result says
// the remote-tracking ref is behind.
await writeFile(join(project, 'source.txt'), 'fourth\n');
git('commit', '-qam', 'fourth');
const localTip = git('rev-parse', 'HEAD');
git('branch', '-f', 'initiative/I1', localTip);
const localAhead = prepareInitiative('init-ahead', localTip, '--initiative', 'I1');
assert.equal(localAhead.status, 0, JSON.stringify(localAhead.out));
assert.deepEqual(localAhead.out.initiative, {
  ref: 'refs/heads/initiative/I1',
  tip: localTip,
  remoteBehind: remoteTip,
});
const behindRemoteBase = prepareInitiative('init-behind', remoteTip, '--initiative', 'I1');
assert.equal(behindRemoteBase.out.code, 'base-not-initiative-tip');
assert.ok(
  behindRemoteBase.out.message.includes(localTip) && behindRemoteBase.out.message.includes('refs/heads/initiative/I1'),
  'the refusal points at the newer local tip',
);
nothingCreated('init-behind');

// Diverged refs: the remote-tracking ref is the tip and the divergence is reported.
const diverged = git('commit-tree', `${remoteTip}^{tree}`, '-p', tip, '-m', 'diverged');
git('branch', '-f', 'initiative/I1', diverged);
const divergedAtRemote = prepareInitiative('init-diverged', remoteTip, '--initiative', 'I1');
assert.equal(divergedAtRemote.status, 0, JSON.stringify(divergedAtRemote.out));
assert.deepEqual(divergedAtRemote.out.initiative, {
  ref: 'refs/remotes/origin/initiative/I1',
  tip: remoteTip,
  diverged,
});
const divergedLocalBase = prepareInitiative('init-diverged-local', diverged, '--initiative', 'I1');
assert.equal(divergedLocalBase.out.code, 'base-not-initiative-tip');
assert.match(
  divergedLocalBase.out.message,
  new RegExp(`local ref diverged at ${diverged}`, 'u'),
  'the refusal names the diverged local ref',
);
nothingCreated('init-diverged-local');

// --allow-base without --initiative and an invalid initiative id are usage refusals.
for (const [branch, args] of [
  ['init-allow-alone', ['--allow-base', 'why']],
  ['init-bad-id', ['--initiative', 'I1/../x']],
]) {
  const refused = prepareInitiative(branch, tip, ...args);
  assert.equal(refused.status, 1);
  assert.equal(refused.out.code, 'usage', branch);
  nothingCreated(branch);
}

// A relative destination is refused: the coordinator passes an absolute path per its worktree procedure.
const relative = cliResult(
  'prepare',
  '--project',
  project,
  '--branch',
  'worker-five',
  '--path',
  'worktrees/worker-five',
  '--base',
  base,
);
assert.equal(relative.status, 1);
assert.equal(relative.out.code, 'invalid-path');

// Missing required arguments are a usage refusal.
const usage = cliResult('prepare', '--project', project, '--branch', 'worker-six');
assert.equal(usage.status, 1);
assert.equal(usage.out.code, 'usage');

// The core carries the platform's own path semantics, so a Windows path is judged correctly on either host; the
// git and npm steps are injected here and observed as whole argument arrays.
const fakeRun = (responses) => {
  const calls = [];
  const run = async (argv, cwd) => {
    calls.push({ argv, cwd });
    return responses(argv) ?? { status: 0, stdout: '', stderr: '' };
  };
  return { calls, run };
};
const existsFake = (answers) => async (p) => answers[p] ?? false;
const revParse = (stdout) => ({ status: 0, stdout, stderr: '' });
const npm = ['npm', 'ci', '--prefix', 'tooling/quality', '--ignore-scripts', '--no-audit', '--no-fund'];
const npmHost = ['npm', 'ci', '--prefix', 'tooling/host-tests', '--ignore-scripts', '--no-audit', '--no-fund'];
const WIN_BASE = 'a'.repeat(40);

// Windows: an absolute drive path is accepted, and the created worktree path reaches git and npm as one argument.
{
  const destination = 'C:\\repo-worktrees\\worker-one';
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-one') return { status: 1, stdout: '', stderr: '' }; // the branch does not exist yet
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`); // the repository check and the base resolution
    return undefined; // the worktree add and the installs succeed
  });
  const result = await prepareWorktree(
    { project: 'C:\\repo', branch: 'worker-one', path: destination, base: WIN_BASE },
    {
      path: win32,
      npmCommand: ['npm'],
      exists: existsFake({
        'C:\\repo-worktrees\\worker-one\\tooling\\quality\\package.json': true,
        'C:\\repo-worktrees\\worker-one\\tooling\\host-tests\\package.json': true,
      }),
      run: fake.run,
    },
  );
  assert.equal(result.ok, true);
  assert.equal(result.path, destination);
  assert.deepEqual(result.installs, [
    { owner: 'isSWF', name: 'tooling/quality', status: 'installed' },
    { owner: 'isSWF', name: 'tooling/host-tests', status: 'installed' },
  ]);
  const add = fake.calls.find((call) => call.argv[3] === 'worktree');
  assert.deepEqual(add, {
    argv: ['git', '-C', 'C:\\repo', 'worktree', 'add', '-b', 'worker-one', destination, WIN_BASE],
    cwd: 'C:\\repo',
  });
  const quality = fake.calls.find((call) => call.argv.includes('tooling/quality'));
  assert.deepEqual(quality, { argv: npm, cwd: destination }, 'the locked install runs in the created worktree');
  const host = fake.calls.find((call) => call.argv.includes('tooling/host-tests'));
  assert.deepEqual(host, { argv: npmHost, cwd: destination });
}

// Windows: --initiative compares the resolved base with the initiative ref read through git, before the worktree add.
{
  const OTHER = 'b'.repeat(40);
  const attempt = async (tipSha) => {
    const fake = fakeRun((argv) => {
      if (argv[6] === 'refs/heads/worker-one') return { status: 1, stdout: '', stderr: '' };
      if (argv[5] === `${WIN_BASE}^{commit}`) return revParse(`${WIN_BASE}\n`);
      if (argv[6] === 'refs/remotes/origin/initiative/I1^{commit}') return revParse(`${tipSha}\n`);
      if (argv[4] === '--git-common-dir') return revParse('.git\n');
      if (argv[3] === 'rev-parse') return { status: 1, stdout: '', stderr: '' };
      return undefined;
    });
    const result = await prepareWorktree(
      {
        project: 'C:\\repo',
        branch: 'worker-one',
        path: 'C:\\repo-worktrees\\worker-one',
        base: WIN_BASE,
        initiative: 'I1',
      },
      { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ).catch((error) => error);
    return { fake, result };
  };
  const accepted = await attempt(WIN_BASE);
  assert.equal(accepted.result.ok, true, String(accepted.result.message));
  assert.deepEqual(accepted.result.initiative, { ref: 'refs/remotes/origin/initiative/I1', tip: WIN_BASE });
  const refused = await attempt(OTHER);
  assert.equal(refused.result.code, 'base-not-initiative-tip');
  assert.equal(
    refused.fake.calls.some((call) => call.argv[3] === 'worktree'),
    false,
    'a stale base refuses before the worktree is created',
  );
}

// Windows: a drive-relative path is not absolute, so it is refused before any Git call.
{
  const fake = fakeRun(() => undefined);
  await assert.rejects(
    prepareWorktree(
      { project: 'C:\\repo', branch: 'worker-one', path: 'C:repo-worktrees\\worker-one', base: WIN_BASE },
      { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ),
    (error) => error.code === 'invalid-path',
  );
  assert.deepEqual(fake.calls, [], 'a malformed path refuses before anything runs');
}

// POSIX: a relative path is refused the same way.
{
  const fake = fakeRun(() => undefined);
  await assert.rejects(
    prepareWorktree(
      { project: '/repo', branch: 'worker-one', path: 'worktrees/worker-one', base: WIN_BASE },
      { path: posix, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ),
    (error) => error.code === 'invalid-path',
  );
}

// An existing branch refuses before the worktree add runs.
{
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-one') return { status: 0, stdout: `${WIN_BASE}\n`, stderr: '' };
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`);
    return undefined;
  });
  await assert.rejects(
    prepareWorktree(
      { project: 'C:\\repo', branch: 'worker-one', path: 'C:\\repo-worktrees\\worker-one', base: WIN_BASE },
      { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ),
    (error) => error.code === 'branch-exists',
  );
  assert.equal(
    fake.calls.some((call) => call.argv[3] === 'worktree'),
    false,
    'an existing branch refuses before the worktree is created',
  );
}

// A base that resolves to no commit refuses before the worktree add runs.
{
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-two') return { status: 1, stdout: '', stderr: '' };
    if (argv[5] === `${WIN_BASE}^{commit}`) return { status: 1, stdout: '', stderr: '' };
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`);
    return undefined;
  });
  await assert.rejects(
    prepareWorktree(
      { project: 'C:\\repo', branch: 'worker-two', path: 'C:\\repo-worktrees\\worker-two', base: WIN_BASE },
      { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ),
    (error) => error.code === 'base-not-found',
  );
  assert.equal(
    fake.calls.some((call) => call.argv[3] === 'worktree'),
    false,
  );
}

// A failed worktree add is reported with Git's stderr, and no install runs.
{
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-one') return { status: 1, stdout: '', stderr: '' }; // the branch does not exist yet
    if (argv[3] === 'worktree') return { status: 128, stdout: '', stderr: 'fatal: something failed\n' };
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`);
    return undefined;
  });
  await assert.rejects(
    prepareWorktree(
      { project: 'C:\\repo', branch: 'worker-one', path: 'C:\\repo-worktrees\\worker-one', base: WIN_BASE },
      { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
    ),
    (error) => error.code === 'worktree-add-failed' && /fatal: something failed/u.test(error.message),
  );
  assert.equal(
    fake.calls.some((call) => call.argv[0] === 'npm'),
    false,
    'a failed creation runs no install',
  );
}

// A failed install is reported with the step's name and npm's stderr, after the worktree was created.
{
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-one') return { status: 1, stdout: '', stderr: '' }; // the branch does not exist yet
    if (argv[0] === 'npm' && argv.includes('tooling/quality'))
      return { status: 1, stdout: '', stderr: 'npm error locked\n' };
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`);
    return undefined;
  });
  await assert.rejects(
    prepareWorktree(
      { project: 'C:\\repo', branch: 'worker-one', path: 'C:\\repo-worktrees\\worker-one', base: WIN_BASE },
      {
        path: win32,
        npmCommand: ['npm'],
        exists: existsFake({ 'C:\\repo-worktrees\\worker-one\\tooling\\quality\\package.json': true }),
        run: fake.run,
      },
    ),
    (error) =>
      error.code === 'install-failed' && error.step === 'tooling/quality' && /npm error locked/u.test(error.message),
  );
  assert.match(
    fake.calls.find((call) => call.argv[3] === 'worktree').cwd,
    /repo$/u,
    'the worktree add ran before the install failed',
  );
}

// A project's declared installs, read from its base branch: prepare runs them at the new worktree's root and reports each one.
{
  const declaring = join(root, 'declaring');
  await mkdir(declaring);
  initRepository(declaring, ['-b', 'main']);
  const inDeclaring = (...args) => {
    const result = spawnSync('git', ['-C', declaring, ...args], { encoding: 'utf8', timeout: 15000 });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  inDeclaring('config', 'user.email', 't@example.invalid');
  inDeclaring('config', 'user.name', 'T');
  await mkdir(join(declaring, '.isswf'));
  const commitDeclaration = async (text) => {
    await writeFile(join(declaring, '.isswf', 'project-guards.json'), text);
    inDeclaring('add', '-A');
    inDeclaring('commit', '-qm', 'declaration');
  };
  const declaration = (lockedInstalls) => JSON.stringify({ schemaVersion: 1, lockedInstalls });
  await writeFile(
    join(declaring, 'install.mjs'),
    "import { writeFileSync } from 'node:fs';\nwriteFileSync('installed.txt', 'yes');\n",
  );
  await writeFile(join(declaring, 'fail.mjs'), "console.error('lock is stale');\nprocess.exit(3);\n");
  await commitDeclaration(declaration(['node install.mjs']));
  const prepare = (branch) =>
    cliResult(
      'prepare',
      '--project',
      declaring,
      '--branch',
      branch,
      '--path',
      join(worktreeRoot, branch),
      '--base',
      inDeclaring('rev-parse', 'HEAD'),
    );
  const ran = prepare('declared-one');
  assert.equal(ran.status, 0, JSON.stringify(ran.out));
  assert.deepEqual(ran.out.installs.slice(2), [{ command: 'node install.mjs', status: 'installed' }]);
  assert.equal(ran.out.declaredInstallsSkipped, undefined);
  assert.equal(await readFile(join(worktreeRoot, 'declared-one', 'installed.txt'), 'utf8'), 'yes');

  await commitDeclaration(declaration(['node fail.mjs', 'node install.mjs']));
  const failed = prepare('declared-fail');
  assert.equal(failed.status, 1);
  assert.equal(failed.out.code, 'install-failed');
  assert.equal(failed.out.step, 'node fail.mjs');
  assert.match(failed.out.message, /lock is stale/u);

  inDeclaring('config', 'isswf.baseBranch', 'missing');
  const unread = prepare('declared-no-base');
  assert.equal(unread.status, 0, JSON.stringify(unread.out));
  assert.match(unread.out.declaredInstallsSkipped, /refs\/heads\/missing/u, 'a missing base branch is reported');
  inDeclaring('config', '--unset', 'isswf.baseBranch');

  await commitDeclaration('{');
  const broken = prepare('declared-broken');
  assert.equal(broken.out.code, 'project-guards-invalid', JSON.stringify(broken.out));
  assert.match(broken.out.message, /not valid JSON/u);
  assert.equal(inDeclaring('branch', '--list', 'declared-broken'), '', 'a malformed declaration creates no branch');
  assert.doesNotMatch(inDeclaring('worktree', 'list', '--porcelain'), /declared-broken/u);
}

// Windows: a declared command runs through cmd, so a `.cmd` shim is found, with a path to a script in its own separators.
{
  const declared = ['pip install -r requirements.txt', './gradlew dependencies'];
  const fake = fakeRun((argv) => {
    if (argv[6] === 'refs/heads/worker-one') return { status: 1, stdout: '', stderr: '' };
    if (argv.includes('ls-tree')) return revParse(`100644 blob ${'c'.repeat(40)}\t.isswf/project-guards.json\0`);
    if (argv.includes('cat-file')) return revParse(JSON.stringify({ schemaVersion: 1, lockedInstalls: declared }));
    if (argv[3] === 'rev-parse') return revParse(`${WIN_BASE}\n`);
    return undefined;
  });
  const result = await prepareWorktree(
    { project: 'C:\\repo', branch: 'worker-one', path: 'C:\\repo-worktrees\\worker-one', base: WIN_BASE },
    { path: win32, npmCommand: ['npm'], exists: existsFake({}), run: fake.run },
  );
  assert.deepEqual(
    result.installs.slice(2),
    declared.map((command) => ({ command, status: 'installed' })),
  );
  assert.deepEqual(
    fake.calls.filter((call) => call.argv[0] === 'cmd.exe').map((call) => [...call.argv, call.cwd]),
    [
      ['cmd.exe', '/d', '/s', '/c', 'pip', 'install', '-r', 'requirements.txt', 'C:\\repo-worktrees\\worker-one'],
      ['cmd.exe', '/d', '/s', '/c', '.\\gradlew', 'dependencies', 'C:\\repo-worktrees\\worker-one'],
    ],
  );
}

console.log(
  'PASS worktree prepare: creation, refusals before mutation, Windows and POSIX path semantics, locked installs',
);
