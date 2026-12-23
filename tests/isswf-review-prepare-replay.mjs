import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { chmod, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BRIEF,
  JOB,
  attemptRecord,
  createProject,
  factory,
  git,
  source,
  temp,
  tool,
} from './support/review-prepare-fixture.mjs';

// What review preparation does around the code under review: the replay of RED and GREEN pairs, the review worktree's dependencies, the
// `record` command, the job-tier stamp, the merge-risk floors, visual surfaces and the printed command. The other scenarios are in
// isswf-review-prepare.mjs.

// The locked replay script names every parent folder it locks here, one for each time it runs.
const lockedParents = join(temp, 'locked parents');

try {
  const { root, write, base, briefText, candidate, dropCorrections, prepare, records, refuses, blockOf, clock } =
    await createProject();

  // The state these scenarios start from, as the preparation scenarios in isswf-review-prepare.mjs leave theirs: the job's records are
  // committed and `main` holds no correction attempt, so a later branch switch meets no untracked copy of it.
  dropCorrections();
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'job records without the correction attempt');

  // Replay of the recorded RED and GREEN pairs. Only a command the brief lists at the checkpoint runs; an attempt supplies the commits of
  // a pair, read from the candidate. The scripts are real test files: a failed assertion, a thrown setup error, a missing file and a
  // directory the cleanup cannot remove.
  const core = await import(pathToFileURL(join(source, 'tools/isswf-review-checks-core.mjs')));
  const redFiles = {
    'tests/replay.mjs': "import assert from 'node:assert/strict';\nassert.equal(1, 2, 'replay');\n",
    'tests/crash.mjs': "throw new Error('setup failed');\n",
    'tests/locked.mjs':
      "import assert from 'node:assert/strict';\nimport { appendFileSync, chmodSync } from 'node:fs';\nimport { basename, dirname } from 'node:path';\nconst parent = dirname(process.cwd());\nif (basename(process.cwd()) === 'worktree' && basename(parent).startsWith('isswf-review-checks-')) { chmodSync(parent, 0o500); appendFileSync(" +
      JSON.stringify(lockedParents) +
      ", `${parent}\\n`); console.log(`LOCKED ${parent}`); }\nassert.fail('locked');\n",
  };
  const greenFiles = {
    'tests/replay.mjs': "console.log('replay ok');\n",
    'tests/crash.mjs': "console.log('crash ok');\n",
    'tests/locked.mjs': redFiles['tests/locked.mjs'].replace("assert.fail('locked');\n", ''),
  };
  for (const [path, content] of Object.entries(redFiles)) await write(path, content);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay RED');
  const replayRed = git(root, 'rev-parse', 'HEAD');
  for (const [path, content] of Object.entries(greenFiles)) await write(path, content);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay GREEN');
  const replayGreen = git(root, 'rev-parse', 'HEAD');
  const pair = (red, green, command) => `  - RED ${red} GREEN ${green} \`${command}\`\n`;
  const pairField = (lines) => `- Required red/green commit pairs (if TDD selected):\n${lines}`;
  await write(
    `${JOB}/A800.md`,
    attemptRecord(
      'A800',
      pairField(
        pair(replayRed, replayGreen, 'node tests/replay.mjs') +
          pair(replayRed, replayGreen, 'node tests/extra.mjs') +
          pair(replayRed, replayGreen, 'node tests/other.mjs') +
          `  - RED ${replayRed} and GREEN ${replayGreen} \`node tests/replay.mjs\`\n`,
      ),
    ),
  );
  await write(
    `${JOB}/A901.md`,
    attemptRecord(
      'A901',
      pairField(
        pair(replayRed, replayGreen, 'node tests/replay.mjs') +
          pair(replayRed, replayGreen, 'node tests/crash.mjs') +
          pair(replayRed, replayGreen, 'node tests/absent.mjs') +
          pair(replayRed, replayGreen, 'node tests/locked.mjs') +
          pair(replayGreen, replayRed, 'node tests/replay.mjs'),
      ),
    ),
  );
  const replayBrief =
    '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`, `node tests/crash.mjs`, `node tests/absent.mjs`, `node tests/locked.mjs`, `node tests/extra.mjs`\n  - `git diff --check`\n  - `node tests/tool.mjs --project <worktree> --tier job`\n  - `node tools/isswf-verify.mjs --project <worktree> --tier job`\n';
  await write(BRIEF, briefText(replayBrief));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay attempts and brief');
  const replayCandidate = git(root, 'rev-parse', 'HEAD');
  // An attempt edit that is not in the candidate adds nothing: the working copy names a command the brief lacks.
  await write(
    `${JOB}/A901.md`,
    `${await readFile(join(root, JOB, 'A901.md'), 'utf8')}${pair(replayRed, replayGreen, 'node tests/evil.mjs')}`,
  );
  const replayTree = join(temp, 'replay tree');
  const replayOut = join(temp, 'out-replay');
  const replayed = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': replayOut,
    },
    { allow: false },
  );
  assert.equal(replayed.ok, true, JSON.stringify(replayed));
  const replayBlock = await blockOf(replayed);
  const pairs = replayBlock.replay.pairs;
  const outcomes = (side) => ({ outcome: side.outcome, reason: side.reason, matched: side.matched });
  assert.deepEqual(
    pairs.map((entry) => [entry.command, entry.attempts]),
    [
      ['node tests/replay.mjs', ['A901', 'A800']],
      ['node tests/crash.mjs', ['A901']],
      ['node tests/absent.mjs', ['A901']],
      ['node tests/locked.mjs', ['A901']],
    ],
    'the latest attempt runs first, and a pair an older attempt repeats keeps both attempts',
  );
  assert.deepEqual(
    [pairs[0].red, pairs[0].green].map((side) => [side.commit, outcomes(side)]),
    [
      [replayRed, { outcome: 'assertion-failure', reason: undefined, matched: true }],
      [replayGreen, { outcome: 'passed', reason: undefined, matched: true }],
    ],
    'a RED that ends in a failed assertion is reproduced',
  );
  assert.deepEqual(
    [pairs[1].red, pairs[1].green].map(outcomes),
    [
      { outcome: 'infrastructure', reason: 'not-assertion-failure', matched: false },
      { outcome: 'passed', reason: undefined, matched: true },
    ],
    'a thrown setup error is not a reproduced RED',
  );
  assert.deepEqual(
    [pairs[2].red, pairs[2].green].map(outcomes),
    [
      { outcome: 'infrastructure', reason: 'missing-script', matched: false },
      { outcome: 'infrastructure', reason: 'missing-script', matched: false },
    ],
    'a script the commit lacks is an infrastructure failure',
  );
  assert.equal(
    replayed.promptLines.includes(`review-record: ${replayed.record}`),
    true,
    'the handoff is delivered with failed replays',
  );
  assert.deepEqual(
    replayBlock.skipped
      .filter((entry) => entry.attempt)
      .map(({ attempt, command, reason }) => ({ attempt, command, reason })),
    [
      { attempt: 'A901', command: 'node tests/replay.mjs', reason: 'red-not-ancestor-of-green' },
      { attempt: 'A800', command: 'node tests/other.mjs', reason: 'not-in-brief' },
      { attempt: 'A800', command: undefined, reason: 'unreadable' },
      { attempt: 'A800', command: 'node tests/extra.mjs', reason: 'replay-limit' },
    ],
    'a reversed pair, and in an older attempt an unlisted command, an unreadable line and a pair past the limit, are each named with a reason',
  );
  assert.ok(
    replayBlock.skipped.some(
      (entry) =>
        entry.command === 'node tests/tool.mjs --project <worktree> --tier job' && entry.reason === 'not-eligible',
    ),
    'a brief command with a placeholder records its reason',
  );
  assert.ok(
    replayBlock.skipped.some(
      (entry) =>
        entry.command === 'node tools/isswf-verify.mjs --project <worktree> --tier job' &&
        entry.reason === 'job-tier-stamp-unreadable',
    ),
    'the job-tier verify command records the stamp store answer, unreadable without a remote base',
  );
  assert.equal(
    replayBlock.skipped.some((entry) => /evil/u.test(JSON.stringify(entry))),
    false,
    'an attempt edit outside the candidate is not read',
  );
  assert.deepEqual(
    replayBlock.checks[0].covers,
    ['git diff --check'],
    'the bare range check in the brief takes the range result',
  );
  assert.equal(
    replayBlock.replay.elapsedMs,
    undefined,
    'the written block holds no time, which differs between preparations',
  );
  assert.equal(typeof replayed.replay.elapsedMs, 'number', 'the time the replay added is printed');
  assert.ok(
    replayBlock.checks.some((entry) => entry.argv.join(' ') === 'node tests/crash.mjs'),
    'a brief command runs at the candidate',
  );
  if (process.platform !== 'win32' && process.getuid?.() !== 0) {
    const locked = pairs[3];
    const lockedParent = /LOCKED (.+)/u.exec(locked.red.check.stdout.tail)?.[1];
    assert.ok(lockedParent, 'the locked script ran at its RED commit');
    assert.equal(locked.red.cleanup, 'failed', 'a worktree the cleanup cannot remove is reported');
    assert.equal(locked.red.matched, true, 'a cleanup failure leaves the reproduction as observed');
    spawnSync('chmod', ['-R', 'u+rwx', lockedParent]);
    await rm(lockedParent, { recursive: true, force: true });
    git(root, 'worktree', 'prune');
  }
  await rm(replayed.record);
  // The worktree for a replay cannot be made: every side is an infrastructure failure and the handoff is still written.
  const faulted = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': join(temp, 'out-replay-fault'),
    },
    {
      allow: false,
      env: { TMPDIR: join(temp, 'absent-tmp'), TEMP: join(temp, 'absent-tmp'), TMP: join(temp, 'absent-tmp') },
    },
  );
  assert.equal(faulted.ok, true, JSON.stringify(faulted));
  assert.deepEqual(
    (await blockOf(faulted)).replay.pairs
      .flatMap((entry) => [entry.red.reason, entry.green.reason])
      .filter((reason) => reason !== 'missing-script'),
    Array(6).fill('worktree-fault'),
    'a worktree fault is reported per side',
  );
  await rm(faulted.record);
  // Two preparations of the same candidate into one output directory, with a replayed pair, both succeed: the replay's elapsed time is not in the written bytes.
  const onePair = '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`\n  - `git diff --check`\n';
  await write(BRIEF, briefText(onePair));
  await write(
    `${JOB}/A901.md`,
    attemptRecord('A901', pairField(pair(replayRed, replayGreen, 'node tests/replay.mjs'))),
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'one replay pair brief');
  const timedCandidate = git(root, 'rev-parse', 'HEAD');
  const timedReplayOut = join(temp, 'out-timed-replay');
  for (const ms of [0, 7]) {
    const timed = prepare(
      { '--checkpoint': timedCandidate, '--candidate': timedCandidate, '--base': undefined, '--out': timedReplayOut },
      { allow: false, ...clock(ms) },
    );
    assert.equal(
      timed.ok,
      true,
      `a repeated preparation with a replay under a ${ms} ms clock tick: ${JSON.stringify(timed)}`,
    );
    assert.deepEqual(
      (await blockOf(timed)).replay.pairs.map((entry) => [entry.red.outcome, entry.green.outcome]),
      [['assertion-failure', 'passed']],
      'the reviewer still reads the replay outcomes',
    );
    assert.equal(typeof timed.replay.elapsedMs, 'number', 'the time the replay added is still printed');
    await rm(timed.record);
  }
  // The coordinator skips the replay: the block says so and each pair is named.
  const skippedReplay = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': join(temp, 'out-replay-skip'),
      '--replay': 'skip',
    },
    { allow: false },
  );
  assert.equal(skippedReplay.ok, true, JSON.stringify(skippedReplay));
  const skipBlock = await blockOf(skippedReplay);
  assert.equal(skipBlock.replay.skippedByCoordinator, true, 'the skip is visible in the block');
  assert.equal(skipBlock.replay.pairs.length, 0, 'nothing replays');
  assert.ok(
    skipBlock.skipped.some(
      (entry) => entry.reason === 'replay-skipped-by-coordinator' && entry.command === 'node tests/replay.mjs',
    ),
    'each pair is named with the skip reason',
  );
  await rm(skippedReplay.record);
  // The latest attempt's pair lines the replay cannot run are refused before any worktree, record or handoff file exists; each line is
  // named with its reason. What is not a pair, a pair of an older attempt and a commit fault prepare as before.
  const pairBrief =
    '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`, `pnpm test:single tests/x.test.ts`\n  - `git diff --check`\n';
  const latestCandidate = async (name, lines) => {
    await write(BRIEF, briefText(pairBrief));
    await write(`${JOB}/A950.md`, attemptRecord('A950', lines === undefined ? '' : pairField(lines)));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', name);
    return git(root, 'rev-parse', 'HEAD');
  };
  const prepareLatest = (commit, label, extra = {}) =>
    prepare(
      {
        '--checkpoint': commit,
        '--candidate': commit,
        '--base': undefined,
        '--worktree': join(temp, `tree-${label}`),
        '--out': join(temp, `out-${label}`),
        ...extra,
      },
      { allow: false },
    );
  const unreadableLine = `RED ${replayRed} and GREEN ${replayGreen} \`node tests/replay.mjs\``;
  for (const [label, lines, expected] of [
    [
      'not-eligible',
      pair(replayRed, replayGreen, 'pnpm test:single tests/x.test.ts'),
      [{ attempt: 'A950', line: 'pnpm test:single tests/x.test.ts', reason: 'not-eligible' }],
    ],
    [
      'not-in-brief',
      pair(replayRed, replayGreen, 'node tests/unlisted.mjs'),
      [{ attempt: 'A950', line: 'node tests/unlisted.mjs', reason: 'not-in-brief' }],
    ],
    ['unreadable', `  - ${unreadableLine}\n`, [{ attempt: 'A950', line: `- ${unreadableLine}`, reason: 'unreadable' }]],
    [
      'mixed',
      pair(replayRed, replayGreen, 'node tests/replay.mjs') +
        pair(replayRed, replayGreen, 'pnpm test:single tests/x.test.ts'),
      [{ attempt: 'A950', line: 'pnpm test:single tests/x.test.ts', reason: 'not-eligible' }],
    ],
  ]) {
    const refusedCandidate = await latestCandidate(`latest ${label}`, lines);
    for (const flags of [{}, { '--replay': 'skip' }]) {
      const tag = `${label}${flags['--replay'] ?? ''}`;
      const refused = prepareLatest(refusedCandidate, tag, flags);
      await refuses(refused, 'replay-pair-not-replayable', tag);
      assert.deepEqual(refused.violations, expected, `${tag}: each refused line is named with its reason`);
      assert.match(refused.detail, /RED <sha> GREEN <sha> `node tests\/<file>\.mjs/u, `${tag}: the replayable form`);
      assert.match(refused.detail, /none: <reason>/u, `${tag}: the fallback for a project that cannot run it`);
      assert.match(refused.detail, /Method application report/u, `${tag}: where the commits are reported instead`);
      assert.deepEqual(await readdir(join(temp, `out-${tag}`)).catch(() => []), [], `${tag}: no handoff file`);
      assert.equal(existsSync(join(temp, `tree-${tag}`)), false, `${tag}: no review worktree`);
    }
  }
  const noneReason = `- Required red/green commit pairs (if TDD selected): none: tests run as pnpm scripts; RED ${replayRed} and GREEN ${replayGreen} are in the Method application report\n`;
  for (const [label, record, listed] of [
    ['replayable', pairField(pair(replayRed, replayGreen, 'node tests/replay.mjs')), undefined],
    ['none-reason', noneReason, undefined],
    ['no-field', '', undefined],
    ['commit-fault', pairField(pair('deadbeef', 'cafebabe', 'node tests/replay.mjs')), 'commit-not-found'],
  ]) {
    await write(BRIEF, briefText(pairBrief));
    await write(`${JOB}/A950.md`, attemptRecord('A950', record));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', `latest ${label}`);
    const accepted = prepareLatest(git(root, 'rev-parse', 'HEAD'), `accept-${label}`);
    assert.equal(accepted.ok, true, `${label}: ${JSON.stringify(accepted)}`);
    const acceptedBlock = await blockOf(accepted);
    if (listed)
      assert.ok(
        acceptedBlock.skipped.some((entry) => entry.attempt === 'A950' && entry.reason === listed),
        `${label}: a commit fault is skipped with its reason, not refused`,
      );
    await rm(accepted.record);
    git(root, 'worktree', 'prune');
  }
  git(root, 'reset', '-q', '--hard', replayCandidate);
  git(root, 'worktree', 'remove', '--force', replayTree);
  git(root, 'checkout', '--', `${JOB}/A901.md`);

  // Dependencies of the review worktree: the candidate's locked installs (tooling/quality, tooling/host-tests) come from the project checkout's
  // installed copy when its lockfile equals the candidate's, without leaving the worktree dirty; anything else is a named refusal.
  const lockedPaths = ['tooling/quality', 'tooling/host-tests'];
  for (const name of lockedPaths) {
    await write(`${name}/package.json`, '{"name":"fixture","private":true}\n');
    await write(`${name}/package-lock.json`, '{"lockfileVersion":3}\n');
  }
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'locked installs');
  const depsCandidate = git(root, 'rev-parse', 'HEAD');
  const depsTree = join(temp, 'deps tree');
  const prepareDeps = (extra) =>
    prepare(
      {
        '--checkpoint': depsCandidate,
        '--candidate': depsCandidate,
        '--base': undefined,
        '--worktree': depsTree,
        '--replay': 'skip',
        '--out': join(temp, `out-deps-${Math.random().toString(36).slice(2)}`),
        ...extra,
      },
      { allow: false },
    );
  const refusesDeps = (result, code, name, label) => {
    assert.equal(result.ok, false, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.code, code, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.field, name, `${label}: the refusal names the install`);
    assert.ok(
      result.detail.includes(`npm ci --prefix ${name} --ignore-scripts --no-audit --no-fund`),
      `${label}: the refusal says what to install: ${result.detail}`,
    );
  };
  refusesDeps(prepareDeps(), 'review-deps-missing', 'tooling/quality', 'no installed copy in the project checkout');
  assert.equal((await records()).includes('V003.md'), false, 'a dependency refusal creates no record');
  assert.equal(existsSync(depsTree), false, 'a dependency refusal creates no worktree');
  for (const name of lockedPaths) await write(`${name}/node_modules/marker.txt`, `${name}\n`);
  await write('tooling/host-tests/package-lock.json', '{"lockfileVersion":3,"changed":true}\n');
  refusesDeps(
    prepareDeps(),
    'review-deps-lock-differs',
    'tooling/host-tests',
    'a lockfile that differs from the candidate',
  );
  assert.equal(existsSync(depsTree), false, 'a lockfile refusal creates no worktree');
  await write('tooling/host-tests/package-lock.json', '{"lockfileVersion":3}\n');
  const shared = prepareDeps();
  assert.equal(shared.ok, true, JSON.stringify(shared));
  for (const name of lockedPaths)
    assert.equal(
      await readFile(join(depsTree, ...name.split('/'), 'node_modules', 'marker.txt'), 'utf8'),
      `${name}\n`,
      `${name} is available in the review worktree`,
    );
  assert.equal(
    git(depsTree, 'status', '--porcelain', '--untracked-files=all'),
    '',
    'the linked dependencies leave the review worktree clean',
  );
  assert.equal(git(depsTree, 'ls-files', '--', 'tooling/host-tests/node_modules'), '', 'no tracked file is added');
  await rm(shared.record);
  const reusedDeps = prepareDeps();
  assert.equal(
    reusedDeps.ok,
    true,
    `a worktree that already has its dependencies is reused: ${JSON.stringify(reusedDeps)}`,
  );
  await rm(reusedDeps.record);
  git(root, 'worktree', 'remove', '--force', depsTree);
  // On Windows the removal leaves a directory that holds links on disk; `rm` deletes a link without following it, so the add starts from nothing on every platform.
  await rm(depsTree, { recursive: true, force: true });
  git(root, 'worktree', 'add', '--detach', depsTree, depsCandidate);
  const reusedBare = prepareDeps();
  assert.equal(
    reusedBare.ok,
    true,
    `an existing worktree without its dependencies is reused: ${JSON.stringify(reusedBare)}`,
  );
  for (const name of lockedPaths)
    assert.equal(
      await readFile(join(depsTree, ...name.split('/'), 'node_modules', 'marker.txt'), 'utf8'),
      `${name}\n`,
      `${name} is linked into a reused worktree`,
    );
  await rm(reusedBare.record);
  git(root, 'worktree', 'remove', '--force', depsTree);
  await rm(join(root, 'tooling'), { recursive: true, force: true });
  git(root, 'checkout', '--', 'tooling');

  // A candidate that changes a lock: the review worktree has its own install of the new lock and the project checkout keeps the old one.
  // Each replayed commit runs against the install that matches its lockfile, so the RED of the older pair takes the project's.
  const dependent = (body) =>
    "import assert from 'node:assert/strict';\nconst { value } = await import('../tooling/host-tests/node_modules/fakepkg/index.mjs');\nprocess.stdout.write(value);\n" +
    body;
  const failing = dependent("assert.equal(value, 'never', 'red');\n");
  const commitAll = (name) => {
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', name);
    return git(root, 'rev-parse', 'HEAD');
  };
  const hostLock = 'tooling/host-tests/package-lock.json';
  const [oldLock, newLock] = ['{"lockfileVersion":3}\n', '{"lockfileVersion":3,"changed":true}\n'];
  await write('tests/dep-old.mjs', failing);
  const oldRed = commitAll('dependency RED on the old lock');
  await write(hostLock, newLock);
  await write('tests/dep.mjs', failing);
  const newRed = commitAll('new lock and dependency RED');
  for (const path of ['tests/dep-old.mjs', 'tests/dep.mjs']) await write(path, dependent(''));
  const depGreen = commitAll('dependency GREEN');
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence:\n  - `node tests/dep.mjs`, `node tests/dep-old.mjs`\n  - `git diff --check`\n',
    ),
  );
  await write(
    `${JOB}/A990.md`,
    attemptRecord(
      'A990',
      pairField(pair(newRed, depGreen, 'node tests/dep.mjs') + pair(oldRed, depGreen, 'node tests/dep-old.mjs')),
    ),
  );
  const lockCandidate = commitAll('lock change attempt');
  const install = async (checkout, name, value) => {
    const directory = join(checkout, ...name.split('/'), 'node_modules', 'fakepkg');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.mjs'), `export const value = '${value}';\n`);
  };
  await write(hostLock, oldLock);
  for (const name of lockedPaths) await install(root, name, 'project');
  const lockTree = join(temp, 'lock tree');
  git(root, 'worktree', 'add', '--detach', lockTree, lockCandidate);
  await install(lockTree, 'tooling/host-tests', 'worktree');
  const prepareLock = (label, extra = {}) =>
    prepare(
      {
        '--checkpoint': lockCandidate,
        '--candidate': lockCandidate,
        '--base': undefined,
        '--out': join(temp, `out-lock-${label}`),
        ...extra,
      },
      { allow: false },
    );
  const sides = (block) =>
    block.replay.pairs.map((entry) =>
      [entry.red, entry.green].map((side) => [side.outcome, side.reason, side.check.stdout.tail]),
    );
  const checkBytes = [];
  for (const run of ['first', 'second']) {
    const owned = prepareLock('owned', { '--worktree': lockTree });
    assert.equal(owned.ok, true, `${run}: ${JSON.stringify(owned)}`);
    assert.deepEqual(
      sides(await blockOf(owned)),
      [
        [
          ['assertion-failure', undefined, 'worktree'],
          ['passed', undefined, 'worktree'],
        ],
        [
          ['assertion-failure', undefined, 'project'],
          ['passed', undefined, 'worktree'],
        ],
      ],
      `${run}: each replayed commit runs against the install of its own lockfile`,
    );
    checkBytes.push(await readFile(JSON.parse(await readFile(owned.handoff.path, 'utf8')).checks.path, 'utf8'));
    await rm(owned.record);
  }
  assert.equal(checkBytes[1], checkBytes[0], 'a repeated preparation writes the same checks bytes');
  // Without a review worktree only the project checkout serves; the refused sides say which checkout an install would help.
  const bare = prepareLock('bare');
  assert.equal(bare.ok, true, JSON.stringify(bare));
  const bareBlock = await blockOf(bare);
  assert.deepEqual(sides(bareBlock), [
    [
      ['infrastructure', 'deps-lock-differs', ''],
      ['infrastructure', 'deps-lock-differs', ''],
    ],
    [
      ['assertion-failure', undefined, 'project'],
      ['infrastructure', 'deps-lock-differs', ''],
    ],
  ]);
  const { detail } = bareBlock.replay.pairs[0].red;
  assert.ok(detail.includes('`--worktree <path>`'), detail);
  assert.ok(detail.includes('npm ci --prefix tooling/host-tests --ignore-scripts'), detail);
  await rm(bare.record);
  git(root, 'worktree', 'remove', '--force', lockTree);
  await rm(lockTree, { recursive: true, force: true });
  // A worktree that does not exist yet: the refusal gives the step that creates it before the install there.
  const unmade = prepareLock('unmade', { '--worktree': lockTree });
  assert.equal(unmade.code, 'review-deps-lock-differs', JSON.stringify(unmade));
  assert.ok(unmade.detail.includes(`git worktree add --detach "${lockTree}" ${lockCandidate}`), unmade.detail);
  assert.equal(existsSync(lockTree), false, 'the refusal creates no worktree');
  await rm(join(root, 'tooling'), { recursive: true, force: true });
  git(root, 'checkout', '--', 'tooling');

  // The parser reads one line per pair and never lends one pair's command to another; Windows and POSIX path forms and paths with spaces.
  assert.equal(typeof core.replayRequests, 'function', 'the core parses the pair lines');
  const lines = [
    `- Required red/green commit pairs:`,
    `  - RED aaaaaaa GREEN bbbbbbb \`node tests/a.mjs\``,
    `  - RED ccccccc GREEN ddddddd`,
    `  - RED eeeeeee GREEN fffffff \`node tests/b.mjs\` and \`node tests/c.mjs\``,
  ].join('\n');
  const parsed = core.replayRequests([{ id: 'A001', text: lines }]);
  assert.deepEqual(
    parsed.map(({ attempt, red, green, command, reason }) => ({ attempt, red, green, command, reason })),
    [
      { attempt: 'A001', red: 'aaaaaaa', green: 'bbbbbbb', command: 'node tests/a.mjs', reason: undefined },
      { attempt: 'A001', red: undefined, green: undefined, command: undefined, reason: 'unreadable' },
      { attempt: 'A001', red: undefined, green: undefined, command: undefined, reason: 'unreadable' },
    ],
    'only a line in the template form is a pair; a line in another form is unreadable and takes no command of another line',
  );
  for (const command of [
    'node tests\\a.mjs',
    'node C:\\repo\\tests\\a.mjs',
    'node /abs/tests/a.mjs',
    'node tests/../a.mjs',
    'node tests/my test.mjs',
  ])
    assert.equal(core.replayCommand(command), undefined, `${command} is not a replayable command`);
  assert.deepEqual(
    core.replayCommand('node tests/a.mjs .'),
    ['node', 'tests/a.mjs', '.'],
    'a POSIX-form test path replays',
  );
  assert.deepEqual(
    core.classifyReplay({ exitCode: null, signal: 'SIGKILL', timedOut: false, stderr: { tail: '' } }, 'red'),
    { outcome: 'infrastructure', reason: 'signal' },
  );
  assert.deepEqual(
    core.classifyReplay({ exitCode: null, signal: 'SIGTERM', timedOut: true, stderr: { tail: '' } }, 'red'),
    { outcome: 'infrastructure', reason: 'timeout' },
  );
  assert.deepEqual(
    core.classifyReplay(
      { exitCode: null, signal: null, timedOut: false, error: 'ENOENT', stderr: { tail: '' } },
      'red',
    ),
    { outcome: 'infrastructure', reason: 'spawn-error' },
  );
  assert.deepEqual(
    core.classifyReplay(
      { exitCode: 1, signal: null, timedOut: false, stderr: { tail: "code: 'ERR_ASSERTION'" } },
      'red',
    ),
    { outcome: 'assertion-failure' },
  );

  // `record` writes the prepared review record from the dispatch result: the Run line from the session id, the timestamp from startedAt,
  // the prepared round line and the report from finalText; a result without a report or a start time is refused and changes nothing.
  const recordTemplate = (await readFile(join(source, '.factory/templates/review.md'), 'utf8')).replaceAll(
    '\r\n',
    '\n',
  );
  // The scenarios below are about the dispatch and the record, not about an attempt: the fixture drops the attempt records the replay scenarios left,
  // so the default candidate, which predates them, is the one the job's latest attempt names.
  for (const name of readdirSync(join(root, JOB)).filter((entry) => /^A\d{3}\.md$/u.test(entry) && entry !== 'A100.md'))
    git(root, 'rm', '-q', '-f', '--ignore-unmatch', `${JOB}/${name}`);
  git(root, 'commit', '-qm', 'drop the replay scenarios attempts', '--allow-empty');
  const prepared = prepare({ '--out': join(temp, 'out-record') });
  assert.equal(prepared.ok, true, JSON.stringify(prepared));
  const preparedLines = (await readFile(prepared.record, 'utf8')).split('\n');
  const roundLine = preparedLines.find((line) => line.startsWith('- Review round in this job'));
  const reviewerReport = recordTemplate
    .split('\n')
    .filter((line) => !line.startsWith('- Run:'))
    .map((line) => {
      if (line.startsWith('- Job ID and review ID:')) return `- Job ID and review ID: I0001/J001, ${prepared.id}`;
      if (line.startsWith('- Review round in this job')) return '- Review round in this job, and prior review IDs: 9';
      if (line.startsWith('- Base commit SHA:')) return `- Base commit SHA: ${base}`;
      if (line.startsWith('- Candidate commit SHA'))
        return `- Candidate commit SHA, or reproducible snapshot identity: ${candidate}`;
      if (line.startsWith('- Review timestamp:')) return '- Review timestamp: exact time not observed';
      if (line.startsWith('- Verdict:')) return '- Verdict: pass';
      if (line.startsWith('- Aggregate verdict'))
        return "- Aggregate verdict, copied verbatim from the reviewer's report header: pass";
      return line;
    })
    .join('\n');
  const dispatchResult = (extra = {}) => ({
    kind: 'isswf.dispatch',
    dispatchId: '0b6a3e1c-1111-4222-8333-444455556666',
    status: 'finished',
    agent: 'claude',
    sessionId: 'sess-7f3a',
    startedAt: '2026-12-17T10:20:30.456Z',
    recordDir: 'C:\\Users\\Jane Doe\\run',
    finalText: `Preface.\n\n${reviewerReport}`,
    ...extra,
  });
  const resultFile = async (name, result) => {
    const file = join(temp, name);
    await writeFile(file, typeof result === 'string' ? result : JSON.stringify(result));
    return file;
  };
  const writeRecord = (result) =>
    tool([
      'record',
      '--project',
      root,
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--record',
      prepared.id,
      '--result',
      result,
    ]);
  const unfilled = await readFile(prepared.record, 'utf8');
  for (const [name, result, code] of [
    ['not-json', 'not json', 'result-invalid'],
    ['no-text', dispatchResult({ finalText: '  ' }), 'result-no-report'],
    ['no-start', dispatchResult({ startedAt: 'yesterday' }), 'result-invalid'],
  ]) {
    const refused = writeRecord(await resultFile(`${name}.json`, result));
    assert.equal(refused.code, code, `${name}: ${JSON.stringify(refused)}`);
    assert.equal(await readFile(prepared.record, 'utf8'), unfilled, `${name}: a refusal leaves the prepared record`);
  }
  const written = writeRecord(await resultFile('result.json', dispatchResult()));
  assert.equal(written.ok, true, JSON.stringify(written));
  assert.deepEqual(
    written.belowFloor?.map(({ code, field }) => `${code} ${field}`),
    ['merge-risk-below-floor Verification:'],
    'the result reports a floored dimension the report left ungraded',
  );
  const filled = (await readFile(prepared.record, 'utf8')).split('\n');
  assert.ok(filled.includes('- Run: claude session=sess-7f3a'), 'the Run line names the session');
  assert.ok(filled.includes('- Review timestamp: 2026-12-17T10:20:30Z (UTC)'), 'the timestamp is the dispatch start');
  assert.equal(
    filled.find((line) => line.startsWith('- Review round in this job')),
    roundLine,
    'the prepared round and prior reviews stay',
  );
  assert.equal(filled[0], '# Review report', 'the preface before the heading is dropped');
  assert.equal(
    writeRecord(await resultFile('again.json', dispatchResult())).code,
    'record-exists',
    'a filled record is not replaced',
  );

  // The mechanical floors: the candidate has no verification stamp and no checkout ran the brief's check, so both floors are Verification; the handoff JSON,
  // the reviewer task and the prepared record state it, and `record` keeps the coordinator's line even though the reviewer's report has none.
  const floorLineOf = (lines) => lines.find((line) => line.startsWith('- Mechanical floors:'));
  const preparedFloor = floorLineOf(preparedLines);
  assert.ok(
    preparedFloor?.includes('verification:high') &&
      !preparedFloor.includes('overall:') &&
      !preparedFloor.includes('rollback-cost:'),
    `the prepared record states the verification floor: ${preparedFloor}`,
  );
  assert.equal(
    preparedLines.indexOf(preparedFloor),
    preparedLines.findIndex((line) => line.startsWith('- Impact:')) - 1,
    'the floor line is the first bullet of the Merge risk section',
  );
  assert.equal(floorLineOf(filled), preparedFloor, 'the recorded report keeps the coordinator-written floor line');
  const floorEnvelope = JSON.parse(await readFile(prepared.handoff.path, 'utf8'));
  assert.deepEqual(
    floorEnvelope.riskFloors.floors.map(({ dimension, level, source }) => `${dimension}:${level}:${source}`),
    ['verification:high:no-stamp', 'verification:high:check-without-result'],
    'the handoff JSON lists each floor with its source',
  );
  assert.ok(
    floorEnvelope.riskFloors.floors[0].reason.includes('job-tier') &&
      floorEnvelope.riskFloors.floors[1].reason.includes('node --version') &&
      floorEnvelope.riskFloors.line === preparedFloor.slice(2),
    'the handoff JSON gives the reason and the line',
  );
  assert.ok(
    (await readFile(prepared.taskFile, 'utf8')).includes(preparedFloor.slice(2)),
    'the reviewer task states the floor line',
  );
  // A candidate no job-tier stamp covers is prepared all the same, with one warning on the result and on stderr that names the command to run and the
  // store's answer; a stamp the store accepts for the candidate removes it. The fixture has no origin/main, so the store first answers unreadable.
  const stampWarnings = (result) => (result.warnings ?? []).filter((text) => text.includes('isswf-verify --tier job'));
  const warnsAbout = (result, answer) => {
    assert.equal(stampWarnings(result).length, 1, `stamp warnings: ${JSON.stringify(result.warnings)}`);
    const [text] = stampWarnings(result);
    assert.ok(
      text.includes(candidate) && text.includes(`answers ${answer}`),
      `the warning names the candidate and ${answer}: ${text}`,
    );
    assert.ok(result.stderr.includes(`warning: ${text}`), `stderr repeats the warning: ${result.stderr}`);
  };
  warnsAbout(prepared, 'unreadable');
  await rm(prepared.record);

  // A Codex reviewer gets the Codex child guide and agent, and its dispatch result is recorded as `codex session=<id>`.
  const codexPrepared = prepare({ '--out': join(temp, 'out-codex-record'), '--host': 'codex' });
  assert.equal(codexPrepared.ok, true, JSON.stringify(codexPrepared));
  assert.ok(
    codexPrepared.dispatch.includes(' --agent codex --role isswf-reviewer '),
    'the command names the Codex agent',
  );
  assert.ok(
    (await readFile(codexPrepared.taskFile, 'utf8'))
      .split('\n')
      .includes(`Child context: ${join(factory, '.agents', 'hosts', 'codex-child.md')}`),
    'the Codex task names the Codex child guide',
  );
  const codexWritten = tool([
    'record',
    '--project',
    root,
    '--initiative',
    'I0001',
    '--job',
    'J001',
    '--record',
    codexPrepared.id,
    '--result',
    await resultFile(
      'codex-result.json',
      dispatchResult({
        agent: 'codex',
        sessionId: '0190f9e1-77a2-7c3d-8b4e-5f60718293a4',
        finalText: reviewerReport.replaceAll(prepared.id, codexPrepared.id),
      }),
    ),
  ]);
  assert.equal(codexWritten.ok, true, JSON.stringify(codexWritten));
  assert.ok(
    (await readFile(codexPrepared.record, 'utf8'))
      .split('\n')
      .includes('- Run: codex session=0190f9e1-77a2-7c3d-8b4e-5f60718293a4'),
    'the Run line names the Codex session',
  );
  await rm(codexPrepared.record);
  // A result with no session names the record directory, as `~/...` when it is inside the home directory.
  const sessionless = prepare({ '--out': join(temp, 'out-sessionless'), '--host': 'codex' });
  assert.equal(sessionless.ok, true, JSON.stringify(sessionless));
  const home = join(temp, 'home');
  const sessionlessResult = await resultFile(
    'sessionless.json',
    dispatchResult({
      sessionId: '',
      recordDir: join(home, 'runs', 'r1'),
      finalText: reviewerReport.replaceAll(prepared.id, sessionless.id),
    }),
  );
  const sessionlessWritten = tool(
    [
      'record',
      '--project',
      root,
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--record',
      sessionless.id,
      '--result',
      sessionlessResult,
    ],
    { HOME: home, USERPROFILE: home },
  );
  assert.equal(sessionlessWritten.ok, true, JSON.stringify(sessionlessWritten));
  assert.ok(
    (await readFile(sessionless.record, 'utf8'))
      .split('\n')
      .includes('- Run: dispatch id=0b6a3e1c-1111-4222-8333-444455556666 dir=~/runs/r1'),
    'the Run line names the record directory portably',
  );
  await rm(sessionless.record);
  // An OpenCode reviewer gets the OpenCode child guide and agent, and its dispatch result is recorded as `opencode session=<id>`.
  const opencodePrepared = prepare({ '--out': join(temp, 'out-opencode-record'), '--host': 'opencode' });
  assert.equal(opencodePrepared.ok, true, JSON.stringify(opencodePrepared));
  assert.ok(
    opencodePrepared.dispatch.includes(' --agent opencode --role isswf-reviewer '),
    'the command names the OpenCode agent',
  );
  assert.ok(
    (await readFile(opencodePrepared.taskFile, 'utf8'))
      .split('\n')
      .includes(`Child context: ${join(factory, '.agents', 'hosts', 'opencode-child.md')}`),
    'the OpenCode task names the OpenCode child guide',
  );
  const opencodeWritten = tool([
    'record',
    '--project',
    root,
    '--initiative',
    'I0001',
    '--job',
    'J001',
    '--record',
    opencodePrepared.id,
    '--result',
    await resultFile(
      'opencode-result.json',
      dispatchResult({
        agent: 'opencode',
        sessionId: 'ses_2f5a1c0e3ffeWx9Qb7Lk4Zp8Rv',
        finalText: reviewerReport.replaceAll(prepared.id, opencodePrepared.id),
      }),
    ),
  ]);
  assert.equal(opencodeWritten.ok, true, JSON.stringify(opencodeWritten));
  assert.ok(
    (await readFile(opencodePrepared.record, 'utf8'))
      .split('\n')
      .includes('- Run: opencode session=ses_2f5a1c0e3ffeWx9Qb7Lk4Zp8Rv'),
    'the Run line names the OpenCode session',
  );
  await rm(opencodePrepared.record);
  git(root, 'update-ref', 'refs/remotes/origin/main', base);
  const unstamped = prepare({ '--out': join(temp, 'out-unstamped') });
  assert.equal(unstamped.ok, true, JSON.stringify(unstamped));
  warnsAbout(unstamped, 'unstamped');
  await rm(unstamped.record);
  await mkdir(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  await writeFile(
    join(root, '.git/isswf/verification-stamps', `${candidate}.json`),
    JSON.stringify({ candidate, tier: 'job', base, checks: [] }),
  );
  const stamped = prepare({ '--out': join(temp, 'out-stamped') });
  assert.equal(stamped.ok, true, JSON.stringify(stamped));
  assert.deepEqual(stampWarnings(stamped), [], 'a stamped candidate gets no stamp warning');
  assert.ok(!stamped.stderr.includes('isswf-verify'), `stderr is silent about the stamp: ${stamped.stderr}`);
  await rm(stamped.record);
  await rm(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  git(root, 'update-ref', '-d', 'refs/remotes/origin/main');

  // A brief that lists the job-tier verify command: its row in the checks block states the stamp store's answer for the candidate, and the
  // `no-stamp` floor is the only Verification floor of a missing stamp, with the same answer. The unreadable answer is covered by the replay scenario's row.
  git(root, 'switch', '-q', '-c', 'jobtier');
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence:\n  - `git diff --check`\n  - `node tools/isswf-verify.mjs --project <worktree> --tier job`\n',
    ),
  );
  // The earlier scenarios' attempts declare replay pairs this brief does not list; the job-tier row is judged without them.
  for (const name of (await readdir(join(root, JOB))).filter((entry) => /^A\d{3}\.md$/u.test(entry)))
    await rm(join(root, JOB, name));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'brief with the job-tier command');
  const tierCandidate = git(root, 'rev-parse', 'HEAD');
  const verifyCommand = 'node tools/isswf-verify.mjs --project <worktree> --tier job';
  const tierRow = async (label) => {
    const result = prepare({
      '--checkpoint': tierCandidate,
      '--candidate': tierCandidate,
      '--out': join(temp, `out-tier-${label}`),
    });
    assert.equal(result.ok, true, JSON.stringify(result));
    const envelope = JSON.parse(await readFile(result.handoff.path, 'utf8'));
    const block = JSON.parse(await readFile(envelope.checks.path, 'utf8'));
    await rm(result.record);
    return {
      reasons: block.skipped.filter((entry) => entry.command === verifyCommand).map((entry) => entry.reason),
      floors: envelope.riskFloors.floors
        .filter((floor) => floor.dimension === 'verification')
        .map((floor) => floor.source),
    };
  };
  git(root, 'update-ref', 'refs/remotes/origin/main', base);
  assert.deepEqual(
    await tierRow('unstamped'),
    { reasons: ['job-tier-not-stamped'], floors: ['no-stamp'] },
    'an unstamped candidate gives its reason on the row and the one no-stamp floor',
  );
  await mkdir(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  await writeFile(
    join(root, '.git/isswf/verification-stamps', `${tierCandidate}.json`),
    JSON.stringify({ candidate: tierCandidate, tier: 'job', base, checks: [] }),
  );
  assert.deepEqual(
    await tierRow('stamped'),
    { reasons: ['job-tier-stamped'], floors: [] },
    'a stamped candidate gives its reason on the row and no floor',
  );
  await rm(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  git(root, 'update-ref', '-d', 'refs/remotes/origin/main');
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'jobtier');

  // A person-only path, a guard or check path and a declared authority path each floor the level they name; REVIEW.md is read at the base.
  git(root, 'switch', '-q', '-c', 'floors');
  await write(
    'REVIEW.md',
    '# review guide\n\n## Always needs a person\n\n- `.agents/hosts/**`\n\n## Skip unless the change targets them\n',
  );
  git(root, 'add', 'REVIEW.md');
  git(root, 'commit', '-qm', 'review guide with globs');
  const floorBase = git(root, 'rev-parse', 'HEAD');
  await write('.agents/hosts/x.md', 'host\n');
  await write('tools/isswf-record-guard-core.mjs', '// guard\n');
  await write('tools/isswf-dispatch-core.mjs', '// authority\n');
  git(root, 'add', '.agents/hosts/x.md', 'tools');
  git(root, 'commit', '-qm', 'floored paths');
  const floorCandidate = git(root, 'rev-parse', 'HEAD');
  const floored = prepare({
    '--checkpoint': floorCandidate,
    '--candidate': floorCandidate,
    '--base': floorBase,
    '--out': join(temp, 'out-floors'),
  });
  assert.equal(floored.ok, true, JSON.stringify(floored));
  const flooredEnvelope = JSON.parse(await readFile(floored.handoff.path, 'utf8'));
  assert.deepEqual(
    [...new Set(flooredEnvelope.riskFloors.floors.map(({ dimension, source }) => `${dimension}:${source}`))],
    [
      'overall:person-path',
      'rollback-cost:gate-flag',
      'rollback-cost:declared-path',
      'verification:no-stamp',
      'verification:check-without-result',
    ],
  );
  const flooredLine = floorLineOf((await readFile(floored.record, 'utf8')).split('\n'));
  assert.ok(
    flooredLine.includes('overall:high (.agents/hosts/x.md matches') &&
      flooredLine.includes('rollback-cost:medium (') &&
      flooredLine.includes('tools/isswf-dispatch-core.mjs is authority code'),
    flooredLine,
  );
  assert.ok(
    (await readFile(floored.taskFile, 'utf8')).includes(flooredLine.slice(2)),
    'the reviewer task states the floors',
  );
  await rm(floored.record);
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'floors');

  // A candidate that changes a recorded visual surface while the job's latest attempt has no captures: the reviewer task carries the flag line.
  git(root, 'switch', '-q', '-c', 'visual');
  await write(
    '.factory/visual-surfaces.json',
    JSON.stringify({ schemaVersion: 1, surfaces: [{ name: 'web', globs: ['web/**'], route: 'browser driver' }] }),
  );
  git(root, 'add', '.factory/visual-surfaces.json');
  git(root, 'commit', '-qm', 'record surfaces');
  const visualBase = git(root, 'rev-parse', 'HEAD');
  await write('web/index.html', '<p>x</p>\n');
  git(root, 'add', 'web');
  git(root, 'commit', '-qm', 'web change');
  const visualCandidate = git(root, 'rev-parse', 'HEAD');
  const visual = prepare({
    '--checkpoint': visualCandidate,
    '--candidate': visualCandidate,
    '--base': visualBase,
    '--out': join(temp, 'out-visual'),
  });
  assert.equal(visual.ok, true, JSON.stringify(visual));
  assert.ok(
    (await readFile(visual.taskFile, 'utf8'))
      .split('\n')
      .includes(
        'visual-surfaces-without-captures: web; A100 carries no before and after captures (no Visual captures value); the reviewer reports the missing evidence under Spec',
      ),
    'the reviewer task states the visual surfaces line',
  );
  await rm(visual.record);
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'visual');

  // The link kind follows the platform: a directory junction on Windows (no privilege needed), a directory symlink elsewhere. The link is made
  // with that kind, between paths joined by the platform path module, and the exclude pattern uses forward slashes on both.
  const { shareLockedInstalls } = await import(pathToFileURL(join(source, 'tools/isswf-review-deps-core.mjs')));
  const [fakeSource, fakeCheckout] = [join(temp, 'fake source'), join(temp, 'fake checkout')];
  for (const dir of [fakeSource, fakeCheckout]) {
    await mkdir(join(dir, 'tooling', 'host-tests'), { recursive: true });
    await writeFile(join(dir, 'tooling', 'host-tests', 'package.json'), '{}\n');
    await writeFile(join(dir, 'tooling', 'host-tests', 'package-lock.json'), '{"lockfileVersion":3}\n');
  }
  await mkdir(join(fakeSource, 'tooling', 'host-tests', 'node_modules'));
  const links = [];
  await shareLockedInstalls({
    sources: [fakeSource],
    checkout: fakeCheckout,
    git: () => 'exclude-file\n',
    platform: 'win32',
    link: async (...args) => {
      links.push(args);
    },
  });
  assert.deepEqual(
    links,
    [
      [
        join(fakeSource, 'tooling', 'host-tests', 'node_modules'),
        join(fakeCheckout, 'tooling', 'host-tests', 'node_modules'),
        'junction',
      ],
    ],
    'a Windows link is a junction to the installed copy',
  );
  assert.equal(
    await readFile(join(fakeCheckout, 'exclude-file'), 'utf8'),
    '/tooling/host-tests/node_modules\n',
    'the exclude pattern is anchored and uses forward slashes',
  );

  // Risk: an install that matches must not be linked, nor excluded, when a later one is refused: the checkout would stay half prepared.
  const [partSource, partCheckout] = [join(temp, 'part source'), join(temp, 'part checkout')];
  for (const [dir, lastLock] of [
    [partSource, 'installed'],
    [partCheckout, 'wanted'],
  ]) {
    for (const [name, lock] of [
      ['quality', 'same'],
      ['host-tests', lastLock],
    ]) {
      await mkdir(join(dir, 'tooling', name), { recursive: true });
      await writeFile(join(dir, 'tooling', name, 'package.json'), '{}\n');
      await writeFile(join(dir, 'tooling', name, 'package-lock.json'), `{"lock":"${lock}"}\n`);
      if (dir === partSource) await mkdir(join(dir, 'tooling', name, 'node_modules'));
    }
  }
  const partLinks = [];
  await assert.rejects(
    shareLockedInstalls({
      sources: [partSource],
      checkout: partCheckout,
      git: () => 'exclude-file\n',
      link: async (...args) => {
        partLinks.push(args);
      },
    }),
    { code: 'review-deps-lock-differs', field: 'tooling/host-tests' },
  );
  assert.deepEqual(partLinks, [], 'a refusal links nothing');
  await assert.rejects(readFile(join(partCheckout, 'exclude-file')), { code: 'ENOENT' }, 'a refusal excludes nothing');

  // The command is quoted for the shell of the platform it is printed on: single quotes on POSIX, double quotes on Windows.
  const { dispatchCommand } = await import(pathToFileURL(join(source, 'tools/isswf-review-prepare.mjs')));
  assert.equal(
    dispatchCommand({
      factoryRoot: '/opt/isSWF',
      project: "/work/it's here",
      agent: 'pi',
      taskFile: '/tmp/a b/task.md',
      recordDir: '/tmp/a b/run',
      platform: 'linux',
    }),
    "node /opt/isSWF/tools/isswf-dispatch.mjs --project '/work/it'\\''s here' --agent pi --role isswf-reviewer --task-file '/tmp/a b/task.md' --record-dir '/tmp/a b/run'",
  );
  assert.equal(
    dispatchCommand({
      factoryRoot: 'C:\\Users\\Jane Doe\\isSWF',
      project: 'C:\\Work\\proj',
      agent: 'claude',
      taskFile: 'C:\\Temp\\a b\\task.md',
      recordDir: 'C:\\Temp\\a b\\run',
      platform: 'win32',
    }),
    'node "C:\\Users\\Jane Doe\\isSWF\\tools\\isswf-dispatch.mjs" --project C:\\Work\\proj --agent claude --role isswf-reviewer --task-file "C:\\Temp\\a b\\task.md" --record-dir "C:\\Temp\\a b\\run"',
  );
} finally {
  const parents = await readFile(lockedParents, 'utf8').catch(() => '');
  for (const parent of parents.split('\n').filter(Boolean)) {
    // A parent the case above already removed has nothing to unlock.
    await chmod(parent, 0o700).catch(() => {});
    await rm(parent, { recursive: true, force: true });
  }
  await rm(temp, { recursive: true, force: true });
}
console.log('isswf-review-prepare-replay: ok');
