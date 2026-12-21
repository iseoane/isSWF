import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? '.');
const { runCommitCheck, runReviewChecks } = await import(pathToFileURL(join(source, 'tools/review-checks.mjs')).href);
const { classifyReplay, selectChecks } = await import(
  pathToFileURL(join(source, 'tools/isswf-review-checks-core.mjs')).href
);

// The job-tier verify command never runs from the review preparation, whatever its path separators or placeholder; another tier,
// another program and another placeholder command keep their result.
// The script paths are built, not written as literals: the covers check reads a literal repository script path in a test as a script the test loads.
const verify = ['tools', 'isswf-verify.mjs'].join('/');
const verifyWindows = ['tools', 'isswf-verify.mjs'].join('\\');
const verifyBrief = (commands) =>
  `- Checks and expected evidence:\n${commands.map((command) => `  - \`${command}\``).join('\n')}\n`;
const selected = (commands) => selectChecks({ brief: verifyBrief(commands), records: [] });
for (const command of [
  `node ${verify} --project <worktree> --tier job`,
  `node ${verifyWindows} --project <worktree> --tier job`,
  `node <factory-root>/${verify} --tier job --project <worktree>`,
  `node ${verify} --project . --tier job`,
  `node ${verify} --tier=job`,
])
  assert.deepEqual(selected([command]), [{ command, jobTier: true }], command);
for (const command of [
  `node ${verify} --project <worktree> --tier pr`,
  `node ${verify} --project . --tier quick`,
  `node ${verify} --tier job | cat`,
  'node tools/other.mjs --project <worktree> --tier job',
])
  assert.equal(selected([command])[0].jobTier, undefined, `${command} is not the job-tier verify command`);
assert.deepEqual(
  selected([`node ${verify} --project <worktree> --tier quick`, 'node tests/a.mjs --project <worktree>']),
  [
    { command: `node ${verify} --project <worktree> --tier quick`, reason: 'not-eligible' },
    { command: 'node tests/a.mjs --project <worktree>', reason: 'not-eligible' },
  ],
  'another tier and another placeholder command stay not-eligible',
);
assert.deepEqual(
  selected([`node ${verify} --project . --tier quick`]),
  [
    {
      command: `node ${verify} --project . --tier quick`,
      argv: ['node', `${verify}`, '--project', '.', '--tier', 'quick'],
    },
  ],
  'another tier without a placeholder keeps its argument list',
);

const locator = process.platform === 'win32' ? 'where.exe' : 'which';
const gitPath = spawnSync(locator, ['git'], { encoding: 'utf8' }).stdout.trim().split(/\r?\n/u)[0];
assert.ok(gitPath);
const git = await realpath(gitPath);
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-checks-')));

function gitRun(args) {
  const result = spawnSync(git, gitFixtureArgs(args), { cwd: root, encoding: 'utf8', timeout: 10000 });
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
}

const reason = async (spec) => {
  try {
    await runReviewChecks(spec);
    return 'no-error';
  } catch (error) {
    return error.message;
  }
};

try {
  initRepository(root, [], { git });
  gitRun(['config', 'user.email', 'fixture@example.invalid']);
  gitRun(['config', 'user.name', 'Fixture']);
  await writeFile(join(root, 'file.txt'), 'one\n');
  gitRun(['add', 'file.txt']);
  gitRun(['commit', '-q', '-m', 'one']);
  const first = gitRun(['rev-parse', 'HEAD']);
  await writeFile(join(root, 'file.txt'), 'two\n');
  gitRun(['commit', '-q', '-am', 'two']);
  const candidate = gitRun(['rev-parse', 'HEAD']);
  const spec = (commands) => ({ version: 1, repository: root, gitExecutable: git, candidateSha: candidate, commands });

  // Risk: a block produced on another commit must not be presented as the candidate's checks.
  assert.equal(await reason({ ...spec([['node', '-e', '']]), candidateSha: first }), 'checkout-not-at-candidate');

  // Risk: uncommitted or untracked files change what the checks exercised.
  await writeFile(join(root, 'stray.txt'), 'x');
  assert.equal(await reason(spec([['node', '-e', '']])), 'checkout-not-clean');
  await rm(join(root, 'stray.txt'));

  // Risk: a failing, missing or noisy check must be recorded as failed, with a bounded tail.
  const block = await runReviewChecks({
    ...spec([
      ['node', '-e', 'process.stdout.write("ok")'],
      ['node', '-e', 'process.stderr.write("x".repeat(1 << 20)); process.exitCode = 3'],
      ['isswf-command-that-does-not-exist'],
    ]),
    tailBytes: 256,
  });
  assert.equal(block.kind, 'isswf.review-checks');
  assert.equal(block.candidateSha, candidate);
  assert.equal(block.cleanAfterChecks, true);
  assert.equal(block.passed, false);
  const [passing, noisy, missing] = block.checks;
  assert.deepEqual([passing.exitCode, passing.stdout.tail, passing.stdout.firstFailure], [0, 'ok', null]);
  assert.equal(noisy.exitCode, 3);
  assert.deepEqual([noisy.stderr.bytes, noisy.stderr.truncated, noisy.stderr.tail.length], [1 << 20, true, 256]);
  assert.equal(missing.error, 'ENOENT');

  // Risk: the failing test's line lies before the kept tail, so a reviewer cannot name it (issue #87).
  const script = (body) => ['node', '-e', body];
  const split = 'process.stdout.write("a\\nnot "); setTimeout(() => process.stdout.write("ok 2 - split line\\n"), 100)';
  const [lost, halves, long, named] = (
    await runReviewChecks({
      ...spec([
        script(
          'console.log("ok 1 - fine"); console.log("not ok 2 - lost test"); console.log("y".repeat(1000)); process.exitCode = 1',
        ),
        script(split),
        script('console.log("not ok 3 " + "z".repeat(2000) + "é")'),
        // Risk: the scratch worktree's name in the line would make a repeated run write other bytes.
        { argv: script('console.log("not ok 1 - " + process.cwd())'), commit: first },
      ]),
      tailBytes: 256,
    })
  ).checks;
  assert.equal(lost.stdout.firstFailure, 'not ok 2 - lost test');
  assert.equal(lost.stdout.tail.includes('lost test'), false, 'the tail no longer holds the failing line');
  assert.equal(lost.stderr.firstFailure, null);
  assert.equal(halves.stdout.firstFailure, 'not ok 2 - split line');
  assert.equal(long.stdout.firstFailure, `not ok 3 ${'z'.repeat(503)}`);
  assert.equal(named.stdout.firstFailure, 'not ok 1 - <replay-worktree>');

  // Risk: a timed-out check whose child keeps the pipes open must not hold the block past its timeout.
  const started = Date.now();
  const slow = await runReviewChecks({
    ...spec([
      [
        'node',
        '-e',
        'require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: "inherit" }); setTimeout(() => {}, 20000)',
      ],
    ]),
    timeoutMs: 1000,
  });
  assert.equal(slow.checks[0].timedOut, true);
  assert.equal(slow.passed, false);
  assert.ok(Date.now() - started < 10000, 'the block returns soon after the timeout');

  const passed = await runReviewChecks(spec([['node', '-e', '']]));
  assert.equal(passed.passed, true);

  // Risk: an entry naming an earlier commit must run there while a bare argv entry keeps running on the candidate.
  const worktreesBefore = gitRun(['worktree', 'list']);
  const earlier = await runReviewChecks(
    spec([
      ['node', '-e', 'process.stdout.write(require("node:fs").readFileSync("file.txt", "utf8"))'],
      {
        argv: ['node', '-e', 'process.stdout.write(require("node:fs").readFileSync("file.txt", "utf8"))'],
        commit: first,
      },
    ]),
  );
  assert.deepEqual(
    earlier.checks.map((check) => check.commit),
    [null, first],
  );
  assert.deepEqual(
    earlier.checks.map((check) => check.stdout.tail),
    ['two\n', 'one\n'],
  );
  assert.equal(earlier.cleanAfterChecks, true);
  assert.equal(gitRun(['worktree', 'list']), worktreesBefore);

  // Risk: a failing or timed-out check at an earlier commit must still remove its temporary worktree.
  const failedEarlier = await runReviewChecks({
    ...spec([
      { argv: ['node', '-e', 'process.exit(4)'], commit: first },
      { argv: ['node', '-e', 'setTimeout(() => {}, 20000)'], commit: first },
    ]),
    timeoutMs: 1000,
  });
  assert.deepEqual(
    failedEarlier.checks.map((check) => [check.commit, check.exitCode, check.timedOut]),
    [
      [first, 4, false],
      [first, null, true],
    ],
  );
  assert.equal(failedEarlier.passed, false);
  assert.equal(gitRun(['worktree', 'list']), worktreesBefore);

  // Risk: a temp directory reached through a link (a macOS `/private` link, a Windows short name) must not leave its real-path form in a replayed check's output.
  {
    const realTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-link-')));
    const linkedTemp = join(await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-linkroot-'))), 'link');
    await symlink(realTemp, linkedTemp, 'junction');
    const saved = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP };
    Object.assign(process.env, { TMPDIR: linkedTemp, TEMP: linkedTemp, TMP: linkedTemp });
    try {
      const linked = await runReviewChecks(
        spec([
          {
            argv: ['node', '-e', 'process.stdout.write(require("node:fs").realpathSync(process.cwd()))'],
            commit: first,
          },
        ]),
      );
      assert.equal(
        linked.checks[0].stdout.tail,
        '<replay-worktree>',
        'the real-path form of the scratch directory is hidden',
      );
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await rm(realTemp, { recursive: true, force: true });
      await rm(join(linkedTemp, '..'), { recursive: true, force: true });
    }
  }

  // Risk: a commit the repository does not have must refuse the block before any command runs.
  const marker = join(root, 'ran.txt');
  const unknown = await reason(
    spec([
      ['node', '-e', `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "x")`],
      { argv: ['node', '-e', ''], commit: '0'.repeat(40) },
    ]),
  );
  assert.equal(unknown, 'unknown-commit');
  await assert.rejects(access(marker), { code: 'ENOENT' });

  // Risk: a malformed bare argv entry must refuse the block before an earlier command runs, as it did before commit entries existed.
  for (const bad of [[], [''], ['node', 1], ['node', 'a\0b']]) {
    assert.equal(
      await reason(spec([['node', '-e', `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "x")`], bad])),
      'invalid-commands',
      JSON.stringify(bad),
    );
    await assert.rejects(access(marker), { code: 'ENOENT' });
  }

  // Risk: a replay whose test loads a locked install (issue: J001's replay ended `infrastructure` with ENOENT) must run against the project's
  // installed copy, a lockfile the project's copy does not match must be `infrastructure` naming it, and no path may remove the installed copy.
  {
    const host = join(root, 'tooling', 'host-tests');
    const installed = join(host, 'node_modules', 'fakepkg');
    await mkdir(installed, { recursive: true });
    await writeFile(join(installed, 'package.json'), '{"name":"fakepkg","type":"module","main":"index.mjs"}');
    await writeFile(join(installed, 'index.mjs'), 'export const value = "from-installed-copy";\n');
    await writeFile(join(host, 'package.json'), '{"name":"host-tests","private":true}');
    await writeFile(join(host, 'probe.mjs'), 'import { value } from "fakepkg";\nprocess.stdout.write(value);\n');
    await writeFile(join(host, 'package-lock.json'), '{"lock":"a"}\n');
    gitRun([
      'add',
      'tooling/host-tests/package.json',
      'tooling/host-tests/probe.mjs',
      'tooling/host-tests/package-lock.json',
    ]);
    gitRun(['commit', '-q', '-m', 'host tests, lock a']);
    const lockA = gitRun(['rev-parse', 'HEAD']);
    await writeFile(join(host, 'package-lock.json'), '{"lock":"b"}\n');
    gitRun(['commit', '-q', '-am', 'lock b']);
    const lockB = gitRun(['rev-parse', 'HEAD']);
    const argv = ['node', 'tooling/host-tests/probe.mjs'];
    await writeFile(join(host, 'package-lock.json'), '{"lock":"c"}\n');
    gitRun(['commit', '-q', '-am', 'lock c']);
    const lockC = gitRun(['rev-parse', 'HEAD']);
    await writeFile(join(host, 'package-lock.json'), '{"lock":"b"}\n');
    const replay = (commit, installSources = [root]) =>
      runCommitCheck({ repository: root, gitExecutable: git, argv, commit, timeoutMs: 20000, installSources });

    // A second checkout with its own install for lock a, and one whose install is only a link to the project's.
    const other = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-other-')));
    const linked = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-borrowed-')));
    for (const checkout of [other, linked]) {
      await mkdir(join(checkout, 'tooling', 'host-tests'), { recursive: true });
      await writeFile(join(checkout, 'tooling', 'host-tests', 'package-lock.json'), '{"lock":"a"}\n');
    }
    const otherInstalled = join(other, 'tooling', 'host-tests', 'node_modules', 'fakepkg');
    await mkdir(otherInstalled, { recursive: true });
    await writeFile(join(otherInstalled, 'package.json'), '{"name":"fakepkg","type":"module","main":"index.mjs"}');
    await writeFile(join(otherInstalled, 'index.mjs'), 'export const value = "from-other-copy";\n');
    const borrowed = join(linked, 'tooling', 'host-tests', 'node_modules');
    await symlink(join(host, 'node_modules'), borrowed, 'junction');

    const scratch = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-scratch-')));
    const saved = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP };
    Object.assign(process.env, { TMPDIR: scratch, TEMP: scratch, TMP: scratch });
    try {
      // Risk: each commit must take the first source whose install matches its own lockfile, not one source for every commit.
      for (const [commit, value] of [
        [lockA, 'from-other-copy'],
        [lockB, 'from-installed-copy'],
      ]) {
        const served = await replay(commit, [other, root]);
        assert.deepEqual([served.exitCode, served.stdout.tail, served.error], [0, value, undefined], value);
      }
      // Risk: a lockfile no checkout has must run nothing and say so without naming the scratch worktree, which differs between runs.
      const unserved = await replay(lockC, [other, root]);
      assert.deepEqual([unserved.error, unserved.exitCode], ['deps-lock-differs', null]);
      const { detail } = classifyReplay(unserved, 'red');
      assert.match(detail, /no install of these checkouts serves/u);
      assert.ok(!detail.includes(scratch), detail);
      // Risk: a link to the project's install has the project's packages, whatever lockfile lies beside the link; `npm ci` there would
      // follow the link and replace the project's install, so the link is removed first.
      const followed = await replay(lockA, [linked, root]);
      assert.deepEqual([followed.error, followed.exitCode], ['deps-lock-differs', null]);
      assert.ok(followed.detail.includes(`remove the link ${borrowed}`), followed.detail);
      assert.ok(followed.detail.includes(`in ${linked}`), followed.detail);
      assert.equal((await replay(lockB, [linked, root])).stdout.tail, 'from-installed-copy');

      const shared = await replay(lockB);
      assert.deepEqual([shared.exitCode, shared.stdout.tail, shared.cleanup], [0, 'from-installed-copy', undefined]);
      assert.deepEqual(classifyReplay(shared, 'green'), { outcome: 'passed' });

      const differs = await replay(lockA);
      assert.deepEqual([differs.error, differs.exitCode], ['deps-lock-differs', null]);
      const differsOutcome = classifyReplay(differs, 'red');
      assert.deepEqual([differsOutcome.outcome, differsOutcome.reason], ['infrastructure', 'deps-lock-differs']);

      const absent = await replay(lockB, [join(root, 'tooling')]);
      assert.equal(absent.error, 'deps-missing');
      const absentOutcome = classifyReplay(absent, 'green');
      assert.deepEqual([absentOutcome.outcome, absentOutcome.reason], ['infrastructure', 'deps-missing']);
      assert.match(
        absentOutcome.detail,
        /no installed copy of tooling\/host-tests in .*: no install of these checkouts serves/u,
      );

      // Without an install source the replay keeps today's behavior: the package is not found.
      const unshared = await runCommitCheck({
        repository: root,
        gitExecutable: git,
        argv,
        commit: lockB,
        timeoutMs: 20000,
      });
      assert.equal(unshared.exitCode, 1);

      assert.deepEqual(await readdir(scratch), [], 'every scratch parent is gone');
      assert.equal(
        await readFile(join(installed, 'index.mjs'), 'utf8'),
        'export const value = "from-installed-copy";\n',
      );
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      for (const directory of [scratch, other, linked]) await rm(directory, { recursive: true, force: true });
    }
  }

  console.log(
    'PASS review checks block: candidate binding, clean checkout, failure, missing command and bounded output',
  );
  console.log(
    'PASS review check commits: earlier-commit worktree, bare argv, cleanup on failure and timeout, unknown commit refused',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
