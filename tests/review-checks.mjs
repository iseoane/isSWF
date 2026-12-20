import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? '.');
const { runReviewChecks } = await import(pathToFileURL(join(source, 'tools/review-checks.mjs')).href);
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
  assert.deepEqual([passing.exitCode, passing.stdout.tail], [0, 'ok']);
  assert.equal(noisy.exitCode, 3);
  assert.deepEqual([noisy.stderr.bytes, noisy.stderr.truncated, noisy.stderr.tail.length], [1 << 20, true, 256]);
  assert.equal(missing.error, 'ENOENT');

  // Risk: the failing test's line lies before the kept tail, so a reviewer cannot name it (issue #87).
  const script = (body) => ['node', '-e', body];
  const split = 'process.stdout.write("a\\nnot "); setTimeout(() => process.stdout.write("ok 2 - split line\\n"), 100)';
  const [lost, clean, halves, long] = (
    await runReviewChecks({
      ...spec([
        script('console.log("ok 1 - fine"); console.log("not ok 2 - lost test"); console.log("y".repeat(1000)); process.exitCode = 1'),
        script('console.log("ok 1 - fine")'),
        script(split),
        script('console.log("not ok 3 " + "z".repeat(2000) + "é")'),
      ]),
      tailBytes: 256,
    })
  ).checks;
  assert.equal(lost.stdout.firstFailure, 'not ok 2 - lost test');
  assert.equal(lost.stdout.tail.includes('lost test'), false, 'the tail no longer holds the failing line');
  assert.equal(lost.stderr.firstFailure, null);
  assert.equal(clean.stdout.firstFailure, null);
  assert.equal(halves.stdout.firstFailure, 'not ok 2 - split line');
  assert.equal(long.stdout.firstFailure, `not ok 3 ${'z'.repeat(503)}`);

  // Risk: the scratch worktree's name in the line would make a repeated run write other bytes.
  const named = await runReviewChecks(
    spec([
      {
        argv: ['node', '-e', 'console.log("not ok 1 - " + process.cwd())'],
        commit: first,
      },
    ]),
  );
  assert.match(named.checks[0].stdout.firstFailure, /^not ok 1 - <replay-worktree>$/u);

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

  console.log(
    'PASS review checks block: candidate binding, clean checkout, failure, missing command and bounded output',
  );
  console.log(
    'PASS review check commits: earlier-commit worktree, bare argv, cleanup on failure and timeout, unknown commit refused',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
