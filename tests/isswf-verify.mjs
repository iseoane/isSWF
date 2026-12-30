import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { cloneRepository, initRepository } from './support/git-fixture.mjs';
import {
  check,
  file,
  newRepository,
  git,
  makeRepo,
  node,
  runner,
  sha256,
  statusOf,
  temp,
  verify,
  verifyProcess,
  verifyProcessWith,
  write,
} from './support/verify-fixture.mjs';
import { cliResult } from '../tools/isswf-verify.mjs';

try {
  // Every status a check can end in, from one file.
  const all = makeRepo('statuses', [
    check('ok', node('-e', 'process.stdout.write("fine")')),
    check('bad', node('-e', 'process.stderr.write("broken thing"); process.exit(3)')),
    check(
      'lost',
      node(
        '-e',
        'console.log("ok 1 - fine"); console.log("not ok 2 - lost test"); console.log("y".repeat(6000)); process.exit(1)',
      ),
    ),
    check('slow', node('-e', 'setInterval(() => {}, 1000)'), { timeoutSeconds: 1 }),
    check('launcher', ['npm', 'test']),
    check('unix-npm', ['/usr/bin/npm', 'test']),
    check('win-npx', ['C:\\x\\NPX.CMD']),
    check('exe-npm', ['C:/x/npm.exe']),
    check('batch', ['tool.cmd']),
    check('missing', ['isswf-no-such-executable-xyz']),
    check('elsewhere', node('-e', 'process.exit(0)'), { platforms: ['aix'] }),
  ]);
  const ran = verifyProcess(all.repo, '--base', all.head, '--tier', 'job', '--no-stamp');
  assert.equal(ran.out.ok, true);
  assert.deepEqual(
    ran.out.results.map((result) => result.checkId),
    ['ok', 'bad', 'lost', 'slow', 'launcher', 'unix-npm', 'win-npx', 'exe-npm', 'batch', 'missing', 'elsewhere'],
  );
  assert.deepEqual(statusOf(ran.out), {
    ok: 'passed',
    bad: 'failed',
    lost: 'failed',
    slow: 'timeout',
    launcher: 'refused',
    'unix-npm': 'refused',
    'win-npx': 'refused',
    'exe-npm': 'refused',
    batch: 'refused',
    missing: 'unavailable',
    elsewhere: 'not run',
  });
  const byId = Object.fromEntries(ran.out.results.map((result) => [result.checkId, result]));
  assert.equal(byId.ok.exitCode, 0);
  assert.equal(byId.bad.exitCode, 3);
  assert.match(byId.bad.stderrTail, /broken thing/u);
  // Risk: the failing test's line lies before the kept tail (issue #87).
  assert.equal(byId.lost.stdoutFirstFailure, 'not ok 2 - lost test');
  assert.equal(byId.lost.stdoutTail.includes('lost test'), false);
  assert.equal(byId.lost.stderrFirstFailure, null);
  assert.equal(byId.ok.stdoutFirstFailure, null);
  assert.equal(byId.elsewhere.exitCode, null);
  assert.match(byId.launcher.message, /node <cli\.js>/u);
  assert.match(byId.batch.message, /node <cli\.js>/u);
  assert.equal(byId['unix-npm'].durationMs, undefined, 'a refused check never started');
  assert.equal(ran.status, 1, 'a failed, timed out, refused or unavailable check fails the run');
  // The stamp fields identify the platform, the argv, the candidate and the approved file.
  assert.equal(byId.ok.platform, process.platform);
  assert.equal(byId.ok.argvSha256, sha256(JSON.stringify(node('-e', 'process.stdout.write("fine")'))));
  assert.equal(byId.ok.candidate, all.head);
  assert.equal(byId.ok.dirty, false);
  assert.equal(byId.ok.verificationSha256, sha256(git(all.repo, 'show', 'HEAD:.factory/verification.json') + '\n'));

  // On Windows a check sees the search path under the one name PowerShell and CI give it, however the runner's own shell spells it.
  const names = makeRepo('path-name', [
    check(
      'names',
      node(
        '-e',
        'process.stdout.write(JSON.stringify([Object.keys(process.env).filter(name => /^path$/i.test(name)), require("node:crypto").createHash("sha256").update(process.env.PATH).digest("hex")]))',
      ),
    ),
  ]);
  const { PATH } = process.env;
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^path$/iu.test(name)));
  // Node keeps the first of two case variants in sort order: `PaTh` sorts before `Path`, and `path` after it.
  for (const spelling of process.platform === 'win32' ? ['PATH', 'Path', 'path', 'PaTh'] : ['PATH']) {
    const named = verifyProcessWith(
      { ...inherited, [spelling]: PATH },
      names.repo,
      '--base',
      names.head,
      '--tier',
      'job',
      '--no-stamp',
    );
    assert.deepEqual(
      JSON.parse(named.out.results[0].stdoutTail),
      [[process.platform === 'win32' ? 'Path' : 'PATH'], sha256(PATH)],
      spelling,
    );
  }

  // A git status that cannot be read is unknown, not clean.
  const broken = makeRepo('broken-status', [check('ok', node('-e', ''))]);
  writeFileSync(join(broken.repo, '.git/index'), 'not an index');
  assert.equal(
    (await verify(broken.repo, '--base', broken.head, '--tier', 'job', '--no-stamp')).out.results[0].dirty,
    null,
  );

  // Tiers select by cost; a check outside the tier is reported as not run.
  const tiers = makeRepo('tiers', [
    check('job-one', node('-e', '')),
    check('init-one', node('-e', ''), { cost: 'initiative' }),
    check('ci-one', node('-e', ''), { cost: 'ci' }),
  ]);
  assert.deepEqual(statusOf((await verify(tiers.repo, '--base', tiers.head, '--tier', 'job', '--no-stamp')).out), {
    'job-one': 'passed',
    'init-one': 'not run',
    'ci-one': 'not run',
  });
  const initiative = await verify(tiers.repo, '--base', tiers.head, '--tier', 'initiative');
  assert.deepEqual(statusOf(initiative.out), { 'job-one': 'passed', 'init-one': 'passed', 'ci-one': 'not run' });
  assert.equal(initiative.status, 0, 'checks left not run do not fail the run');
  assert.deepEqual(statusOf((await verify(tiers.repo, '--base', tiers.head, '--only', 'init-one')).out), {
    'init-one': 'passed',
  });
  assert.equal((await verify(tiers.repo, '--base', tiers.head, '--only', 'nope')).out.code, 'check-not-found');

  // A job check whose test file the candidate removed cannot run: node's module-not-found failure says nothing about the candidate.
  // The job tier records it as `not run`, naming the file, only when the candidate's own manifest no longer lists the row; a removed
  // non-test subject still fails.
  const removed = makeRepo(
    'removed-test',
    [
      check('gone', node('tests/isswf-gone.mjs', '.')),
      check('toolgone', node('tools/isswf-gone-tool.mjs', '.')),
      check('kept', node('-e', '')),
    ],
    [],
    { 'tests/isswf-gone.mjs': 'x', 'tools/isswf-gone-tool.mjs': 'x' },
  );
  rmSync(join(removed.repo, 'tests/isswf-gone.mjs'), { force: true });
  rmSync(join(removed.repo, 'tools/isswf-gone-tool.mjs'), { force: true });
  write(removed.repo, '.factory/verification.json', file([check('kept', node('-e', ''))]));
  git(removed.repo, 'commit', '-qam', "remove the retired checks' subjects and their rows");
  const removedRun = await verify(removed.repo, '--base', removed.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(statusOf(removedRun.out), { gone: 'not run', toolgone: 'failed', kept: 'passed' });
  const goneResult = removedRun.out.results.find((result) => result.checkId === 'gone');
  assert.equal(goneResult.exitCode, null);
  assert.match(goneResult.message, /tests\/isswf-gone\.mjs does not exist at the candidate/u);
  assert.equal(removedRun.status, 1, 'a removed non-test subject still fails the run');
  assert.equal(
    (await verify(removed.repo, '--base', removed.head, '--only', 'gone', '--tier', 'job', '--no-stamp')).status,
    0,
    '`--only` of a removed test under the job tier is not run too',
  );

  // The not-run escape above applies only when the candidate's manifest no longer lists the row: a renamed or deleted test file
  // whose row the candidate kept fails instead, naming the missing file and the row still listed, so no stamp vouches for it.
  const renamedRow = makeRepo('renamed-row-kept', [check('moved', node('tests/isswf-moved.mjs', '.'))], [], {
    'tests/isswf-moved.mjs': 'x',
  });
  git(renamedRow.repo, 'mv', 'tests/isswf-moved.mjs', 'tests/isswf-moved-here.mjs');
  write(renamedRow.repo, '.factory/verification.json', file([check('moved', node('tests/isswf-moved-here.mjs', '.'))]));
  git(renamedRow.repo, 'commit', '-qam', 'rename the test file, keep its row');
  const renamedRun = await verify(renamedRow.repo, '--base', renamedRow.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    statusOf(renamedRun.out),
    { moved: 'failed' },
    'a renamed test whose row is still listed fails the run',
  );
  assert.match(
    renamedRun.out.results[0].message,
    /its test file tests\/isswf-moved\.mjs does not exist at the candidate and verification\.json still lists the row/u,
  );
  assert.equal(renamedRun.status, 1);

  const deletedRow = makeRepo('deleted-row-kept', [check('gone', node('tests/isswf-gone-row.mjs', '.'))], [], {
    'tests/isswf-gone-row.mjs': 'x',
  });
  rmSync(join(deletedRow.repo, 'tests/isswf-gone-row.mjs'), { force: true });
  git(deletedRow.repo, 'commit', '-qam', 'delete the test file, keep its row');
  const deletedRun = await verify(deletedRow.repo, '--base', deletedRow.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    statusOf(deletedRun.out),
    { gone: 'failed' },
    'a deleted test whose row is still listed fails the run',
  );
  assert.match(
    deletedRun.out.results[0].message,
    /its test file tests\/isswf-gone-row\.mjs does not exist at the candidate and verification\.json still lists the row/u,
  );
  assert.equal(deletedRun.status, 1);

  // The initiative tier judges a removed test as the job tier does: `not run` when the candidate's manifest dropped the row (a test
  // in a subdirectory too), a failure naming the file and the row when it kept it, and a failure for a non-test subject.
  const retired = makeRepo(
    'initiative-removed-test',
    [
      check('gone', node('tests/isswf-gone.mjs', '.')),
      check('nested', node('tests/sub/isswf-nested.mjs', '.'), { cost: 'initiative' }),
      check('toolgone', node('tools/isswf-gone-tool.mjs', '.')),
      check('kept', node('-e', '')),
    ],
    [],
    { 'tests/isswf-gone.mjs': 'x', 'tests/sub/isswf-nested.mjs': 'x', 'tools/isswf-gone-tool.mjs': 'x' },
  );
  for (const path of ['tests/isswf-gone.mjs', 'tests/sub/isswf-nested.mjs', 'tools/isswf-gone-tool.mjs'])
    rmSync(join(retired.repo, path), { force: true });
  write(retired.repo, '.factory/verification.json', file([check('kept', node('-e', ''))]));
  git(retired.repo, 'commit', '-qam', "remove the retired checks' subjects and their rows");
  const retiredRun = await verify(retired.repo, '--base', retired.head, '--tier', 'initiative');
  assert.deepEqual(statusOf(retiredRun.out), {
    gone: 'not run',
    nested: 'not run',
    toolgone: 'failed',
    kept: 'passed',
  });
  const retiredGone = retiredRun.out.results.find((result) => result.checkId === 'gone');
  assert.equal(retiredGone.exitCode, null);
  assert.match(retiredGone.message, /tests\/isswf-gone\.mjs does not exist at the candidate/u);
  assert.match(
    retiredRun.out.results.find((result) => result.checkId === 'nested').message,
    /tests\/sub\/isswf-nested\.mjs does not exist at the candidate/u,
  );
  assert.equal(retiredRun.status, 1, 'a removed non-test subject still fails the initiative run');

  const retiredOnly = makeRepo(
    'initiative-removed-only',
    [check('gone', node('tests/isswf-gone.mjs', '.'), { cost: 'initiative' }), check('kept', node('-e', ''))],
    [],
    { 'tests/isswf-gone.mjs': 'x' },
  );
  rmSync(join(retiredOnly.repo, 'tests/isswf-gone.mjs'), { force: true });
  write(retiredOnly.repo, '.factory/verification.json', file([check('kept', node('-e', ''))]));
  git(retiredOnly.repo, 'commit', '-qam', 'retire the test and its row');
  const retiredOnlyRun = await verify(retiredOnly.repo, '--base', retiredOnly.head, '--tier', 'initiative');
  assert.deepEqual(
    [retiredOnlyRun.status, statusOf(retiredOnlyRun.out)],
    [0, { gone: 'not run', kept: 'passed' }],
    'a retired test does not fail the initiative run',
  );
  const retiredCommit = git(retiredOnly.repo, 'rev-parse', 'HEAD');
  const retiredStamp = join(
    resolve(retiredOnly.repo, git(retiredOnly.repo, 'rev-parse', '--git-common-dir')),
    'isswf',
    'verification-stamps',
    `${retiredCommit}.json`,
  );
  assert.deepEqual(
    JSON.parse(readFileSync(retiredStamp, 'utf8')).checks,
    [
      { id: 'gone', status: 'not run' },
      { id: 'kept', status: 'passed' },
    ],
    'the stamp lists the retired test as not run',
  );

  const retiredRow = makeRepo(
    'initiative-renamed-row-kept',
    [check('moved', node('tests/isswf-moved.mjs', '.'), { cost: 'initiative' })],
    [],
    { 'tests/isswf-moved.mjs': 'x' },
  );
  git(retiredRow.repo, 'mv', 'tests/isswf-moved.mjs', 'tests/isswf-moved-here.mjs');
  write(
    retiredRow.repo,
    '.factory/verification.json',
    file([check('moved', node('tests/isswf-moved-here.mjs', '.'), { cost: 'initiative' })]),
  );
  git(retiredRow.repo, 'commit', '-qam', 'rename the test file, keep its row');
  const retiredRowRun = await verify(retiredRow.repo, '--base', retiredRow.head, '--tier', 'initiative');
  assert.deepEqual(
    [retiredRowRun.status, statusOf(retiredRowRun.out)],
    [1, { moved: 'failed' }],
    'a renamed test whose row is still listed fails the initiative run',
  );
  assert.match(
    retiredRowRun.out.results[0].message,
    /its test file tests\/isswf-moved\.mjs does not exist at the candidate and verification\.json still lists the row/u,
  );

  const noManifest = makeRepo(
    'initiative-no-manifest',
    [check('gone', node('tests/isswf-gone.mjs', '.'), { cost: 'initiative' })],
    [],
    { 'tests/isswf-gone.mjs': 'x' },
  );
  rmSync(join(noManifest.repo, 'tests/isswf-gone.mjs'), { force: true });
  git(noManifest.repo, 'rm', '-q', '.factory/verification.json');
  git(noManifest.repo, 'commit', '-qam', 'remove the test file and the manifest');
  const noManifestRun = await verify(noManifest.repo, '--base', noManifest.head, '--tier', 'initiative');
  assert.deepEqual(
    [noManifestRun.status, statusOf(noManifestRun.out)],
    [1, { gone: 'failed' }],
    'a candidate without a manifest names no row, so the removed test fails the initiative run',
  );

  // A locked analysis tool (oxlint or Knip under tooling/quality) that was never installed fails the run, and the
  // failure names the exact install command instead of node's module-not-found loader error.
  const lockedTools = makeRepo('locked-tools', [
    check(
      'lint',
      node(
        'tooling/quality/node_modules/oxlint/bin/oxlint',
        '--config',
        'tooling/quality/oxlint.config.json',
        'tools',
        'tests',
        'tooling/quality',
      ),
    ),
    check(
      'dead-code',
      node('tooling/quality/node_modules/knip/bin/knip.js', '--config', 'tooling/quality/knip.json', '--no-progress'),
    ),
  ]);
  const lockedRun = await verify(lockedTools.repo, '--base', lockedTools.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    statusOf(lockedRun.out),
    { lint: 'failed', 'dead-code': 'failed' },
    'a missing locked tool fails, it does not skip',
  );
  for (const result of lockedRun.out.results)
    assert.match(
      result.message,
      /npm ci --prefix tooling\/quality --ignore-scripts --no-audit --no-fund/u,
      `${result.checkId}: the failure names the install command`,
    );
  assert.equal(lockedRun.status, 1, 'a missing locked tool fails the run');

  // The job tier runs a check only when a changed path (base..HEAD, or a tracked working-tree change) is under its covers; a directory entry ends in "/", any other entry is one file.
  const selecting = (name) =>
    makeRepo(
      name,
      [
        check('by-file', node('-e', ''), { covers: ['tools/state-migration.mjs'] }),
        check('by-dir', node('-e', ''), { covers: ['docs/'] }),
        check('always', node('-e', '')),
        check('manifest', node('-e', ''), { covers: ['package.json'] }),
      ],
      [],
      { 'tools/state-migration.mjs': 'one', 'package.json': '{}' },
    );
  const selectedBy = async (repo, base) => {
    const result = await verify(repo, '--base', base, '--tier', 'job', '--no-stamp');
    return {
      result,
      ran: Object.entries(statusOf(result.out))
        .filter(([, status]) => status === 'passed')
        .map(([id]) => id),
    };
  };
  const docsOnly = selecting('select-docs');
  write(docsOnly.repo, 'docs/a.md', 'x');
  git(docsOnly.repo, 'add', '-A');
  git(docsOnly.repo, 'commit', '-qm', 'docs');
  const docsRun = await selectedBy(docsOnly.repo, docsOnly.head);
  assert.deepEqual(docsRun.ran, ['by-dir', 'always'], 'a docs-only diff selects the docs and the always-run checks');
  const skipped = docsRun.result.out.results.find((result) => result.checkId === 'by-file');
  assert.deepEqual(
    [skipped.status, skipped.exitCode, skipped.message],
    ['not run', null, 'no changed path under its covers'],
  );
  assert.equal(docsRun.result.out.selection, 'covers');
  assert.equal(docsRun.result.status, 0, 'a check left out by selection does not fail the run');
  // An exact entry does not match a longer name, and a directory entry does not match a sibling that shares its prefix.
  const lookalike = selecting('select-lookalike');
  write(lookalike.repo, 'tools/state-migration.mjs.bak', 'x');
  write(lookalike.repo, 'docs-extra/a.md', 'x');
  git(lookalike.repo, 'add', '-A');
  git(lookalike.repo, 'commit', '-qm', 'lookalikes');
  assert.deepEqual((await selectedBy(lookalike.repo, lookalike.head)).ran, ['always']);
  const exact = selecting('select-exact');
  write(exact.repo, 'tools/state-migration.mjs', 'two');
  git(exact.repo, 'commit', '-qam', 'tool');
  assert.deepEqual(
    (await selectedBy(exact.repo, exact.head)).ran,
    ['by-file', 'always'],
    'a committed change to a covered file selects its check',
  );
  // A tracked working-tree change counts, staged or not; an untracked file does not.
  const working = selecting('select-working');
  write(working.repo, 'package.json', '{"a":1}');
  write(working.repo, 'docs/untracked.md', 'x');
  assert.deepEqual((await selectedBy(working.repo, working.head)).ran, ['always', 'manifest']);
  git(working.repo, 'add', 'package.json');
  assert.deepEqual(
    (await selectedBy(working.repo, working.head)).ran,
    ['always', 'manifest'],
    'a staged change counts as well',
  );
  // A rename counts under both names.
  const renamed = selecting('select-rename');
  mkdirSync(join(renamed.repo, 'docs'));
  git(renamed.repo, 'mv', 'tools/state-migration.mjs', 'docs/state-migration.md');
  git(renamed.repo, 'commit', '-qm', 'rename');
  assert.deepEqual((await selectedBy(renamed.repo, renamed.head)).ran, ['by-file', 'by-dir', 'always']);
  // With no change, only a check with no covers runs.
  const unchanged = selecting('select-none');
  assert.deepEqual((await selectedBy(unchanged.repo, unchanged.head)).ran, ['always']);
  // Changed paths that cannot be listed run every check and say so.
  const unreadable = selecting('select-unreadable');
  writeFileSync(join(unreadable.repo, '.git/index'), 'not an index');
  const everything = await verify(unreadable.repo, '--base', unreadable.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(Object.values(statusOf(everything.out)), ['passed', 'passed', 'passed', 'passed']);
  assert.match(everything.out.selection, /^all: /u);
  assert.match(everything.stderr, /could not list the changed paths/u);
  // The initiative tier and --only keep every check they name, whatever the diff.
  const unrelated = selecting('select-tiers');
  write(unrelated.repo, 'README.md', 'x');
  git(unrelated.repo, 'add', '-A');
  git(unrelated.repo, 'commit', '-qm', 'readme');
  const wide = await verify(unrelated.repo, '--base', unrelated.head, '--tier', 'initiative');
  assert.deepEqual(Object.values(statusOf(wide.out)), ['passed', 'passed', 'passed', 'passed']);
  assert.equal(wide.out.selection, undefined);
  assert.deepEqual(statusOf((await verify(unrelated.repo, '--base', unrelated.head, '--only', 'by-file')).out), {
    'by-file': 'passed',
  });

  // Checks overlap by default and keep their listed order: each of two checks waits for the other to start, so a one-at-a-time run times both out.
  const rendezvous = (mine, theirs) =>
    node(
      '-e',
      `const fs = require('fs'); fs.writeFileSync(${JSON.stringify(mine)}, ''); const end = Date.now() + 6000; while (!fs.existsSync(${JSON.stringify(theirs)})) { if (Date.now() > end) process.exit(9); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }`,
    );
  const flagA = join(temp, 'overlap-a.flag'),
    flagB = join(temp, 'overlap-b.flag');
  const overlap = makeRepo('overlap', [
    check('first', rendezvous(flagA, flagB), { timeoutSeconds: 30 }),
    check('second', rendezvous(flagB, flagA), { timeoutSeconds: 30 }),
  ]);
  const together = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--no-stamp', '--jobs', '2');
  assert.deepEqual(
    together.out.results.map((result) => [result.checkId, result.status]),
    [
      ['first', 'passed'],
      ['second', 'passed'],
    ],
  );
  rmSync(flagA);
  rmSync(flagB);
  const serial = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--no-stamp', '--jobs', '1');
  assert.deepEqual(
    serial.out.results.map((result) => [result.checkId, result.exitCode]),
    [
      ['first', 9],
      ['second', 0],
    ],
    '--jobs 1 runs one check at a time',
  );
  rmSync(flagA);
  rmSync(flagB);
  const byDefault = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    byDefault.out.results.map((result) => [result.checkId, result.status]),
    [
      ['first', 'passed'],
      ['second', 'passed'],
    ],
    'checks overlap with no --jobs',
  );

  // An exclusive check runs alone: the checks before it finish first and the later ones start after it ends. Under --jobs 2, a scheduler that ignores the flag starts `only` beside `before` and `after` beside `only`.
  const exclusiveFlag = join(temp, 'exclusive.flag'),
    exclusiveDone = join(temp, 'exclusive.done');
  const exclusive = makeRepo('exclusive', [
    check(
      'before',
      node(
        '-e',
        `const fs = require('fs'); const end = Date.now() + 1500; while (!fs.existsSync(${JSON.stringify(exclusiveFlag)})) { if (Date.now() > end) process.exit(0); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); } process.exit(9);`,
      ),
      { timeoutSeconds: 30 },
    ),
    check(
      'only',
      node(
        '-e',
        `const fs = require('fs'); fs.writeFileSync(${JSON.stringify(exclusiveFlag)}, ''); setTimeout(() => fs.writeFileSync(${JSON.stringify(exclusiveDone)}, ''), 250);`,
      ),
      { timeoutSeconds: 30, exclusive: true },
    ),
    check('after', node('-e', `process.exit(require('fs').existsSync(${JSON.stringify(exclusiveDone)}) ? 0 : 9)`), {
      timeoutSeconds: 30,
    }),
  ]);
  const alone = await verify(exclusive.repo, '--base', exclusive.head, '--tier', 'job', '--no-stamp', '--jobs', '2');
  assert.deepEqual(
    alone.out.results.map((result) => [result.checkId, result.exitCode]),
    [
      ['before', 0],
      ['only', 0],
      ['after', 0],
    ],
    'an exclusive check runs with no other check in flight',
  );
  // An exclusive check that this run will not start is not a barrier: `first` and `later` overlap across rows skipped by tier, platform and covers.
  const skippedA = join(temp, 'skipped-exclusive-a.flag'),
    skippedB = join(temp, 'skipped-exclusive-b.flag');
  const skippedRun = makeRepo('exclusive-skipped', [
    check('first', rendezvous(skippedA, skippedB), { timeoutSeconds: 30 }),
    check('other-tier', node('-e', ''), { timeoutSeconds: 30, exclusive: true, cost: 'initiative' }),
    check('other-platform', node('-e', ''), { timeoutSeconds: 30, exclusive: true, platforms: ['aix'] }),
    check('unselected', node('-e', ''), { timeoutSeconds: 30, exclusive: true, covers: ['docs/not-changed.md'] }),
    check('later', rendezvous(skippedB, skippedA), { timeoutSeconds: 30 }),
  ]);
  const overlapSkipped = await verify(
    skippedRun.repo,
    '--base',
    skippedRun.head,
    '--tier',
    'job',
    '--no-stamp',
    '--jobs',
    '2',
  );
  assert.deepEqual(
    overlapSkipped.out.results.map((result) => [result.checkId, result.status]),
    [
      ['first', 'passed'],
      ['other-tier', 'not run'],
      ['other-platform', 'not run'],
      ['unselected', 'not run'],
      ['later', 'passed'],
    ],
    'a skipped exclusive check is not a barrier',
  );
  rmSync(skippedA);
  rmSync(skippedB);
  for (const [index, value] of [1, 'yes', null].entries()) {
    const invalid = makeRepo(`exclusive-invalid-${index}`, [check('invalid', node('-e', ''), { exclusive: value })]);
    assert.equal(
      (await verify(invalid.repo, '--base', invalid.head, '--tier', 'job', '--no-stamp')).out.code,
      'verification-invalid',
      `exclusive ${String(value)}`,
    );
  }
  for (const good of ['1', '12', '999'])
    assert.deepEqual(
      statusOf((await verify(tiers.repo, '--base', tiers.head, '--tier', 'job', '--no-stamp', '--jobs', good)).out),
      { 'job-one': 'passed', 'init-one': 'not run', 'ci-one': 'not run' },
      `--jobs ${good}`,
    );
  for (const bad of ['0', '-1', 'x', '1d', '1000'])
    assert.equal(
      (await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--no-stamp', '--jobs', bad)).out.code,
      'invalid-jobs',
      `--jobs ${bad}`,
    );

  // The approved file comes from the base, not from the candidate that may rewrite it.
  const approved = makeRepo('approved', [check('real', node('-e', 'process.exit(0)'))]);
  write(approved.repo, '.factory/verification.json', file([check('real', node('-e', 'process.exit(5)'))]));
  const edited = await verify(approved.repo, '--base', approved.head, '--tier', 'job', '--no-stamp');
  assert.equal(edited.out.results[0].status, 'passed');
  assert.equal(edited.out.results[0].dirty, true);
  git(approved.repo, 'add', '-A');
  git(approved.repo, 'commit', '-qm', 'candidate rewrites the approved file');
  const committed = await verify(approved.repo, '--base', approved.head, '--tier', 'job', '--no-stamp');
  assert.equal(committed.out.results[0].status, 'passed');
  assert.equal(committed.out.results[0].dirty, false);
  assert.notEqual(committed.out.results[0].candidate, approved.head);

  // Without --base the base is the merge base with origin/main.
  git(approved.repo, 'update-ref', 'refs/remotes/origin/main', approved.head);
  assert.equal((await verify(approved.repo, '--tier', 'job')).out.base, approved.head);
  // Without --base the base is the merge base with the configured base branch.
  const configuredHead = git(approved.repo, 'rev-parse', 'HEAD');
  git(approved.repo, 'config', 'isswf.baseBranch', 'develop');
  git(approved.repo, 'update-ref', 'refs/remotes/origin/develop', configuredHead);
  assert.equal((await verify(approved.repo, '--tier', 'job')).out.base, configuredHead);
  git(approved.repo, 'config', '--unset', 'isswf.baseBranch');

  // {primaryRoot} reaches an interpreter that exists only in the primary checkout, from the primary and from a linked worktree alike.
  const interpreter = process.platform === 'win32' ? 'bin/node-copy.exe' : 'bin/node-copy';
  const sameBinary = `const {realpathSync:r}=require('fs');process.exit(r(process.execPath)===r(process.argv[1])?0:7)`;
  const rooted = makeRepo('rooted', [
    check('rooted', [`{primaryRoot}/${interpreter}`, '-e', sameBinary, `{primaryRoot}/${interpreter}`]),
  ]);
  mkdirSync(join(rooted.repo, 'bin'));
  copyFileSync(process.execPath, join(rooted.repo, interpreter));
  const linked = join(temp, 'rooted-linked');
  git(rooted.repo, 'worktree', 'add', '-q', '--detach', linked);
  const fromPrimary = await verify(rooted.repo, '--base', rooted.head, '--tier', 'job', '--no-stamp');
  const fromLinked = await verify(linked, '--base', rooted.head, '--tier', 'job', '--no-stamp');
  assert.equal(fromPrimary.out.results[0].status, 'passed', 'the placeholder resolves to the primary checkout itself');
  assert.equal(fromLinked.out.results[0].status, 'passed', 'a linked worktree runs the primary checkout interpreter');
  assert.equal(
    fromLinked.out.results[0].argvSha256,
    fromPrimary.out.results[0].argvSha256,
    'the stamp hashes the unresolved argv',
  );
  assert.equal(
    fromPrimary.out.results[0].argvSha256,
    sha256(JSON.stringify([`{primaryRoot}/${interpreter}`, '-e', sameBinary, `{primaryRoot}/${interpreter}`])),
  );
  // A placeholder that does not lead its element names no path under the primary checkout, so the manifest is invalid.
  for (const argv of [
    ['node', 'x{primaryRoot}'],
    ['node', '{primaryRoot}x'],
    ['node', '{primaryRoot}/a{primaryRoot}'],
  ]) {
    const bad = makeRepo('bad-root', [check('bad-root', argv)]);
    assert.equal(
      (await verify(bad.repo, '--base', bad.head, '--tier', 'job', '--no-stamp')).out.code,
      'verification-invalid',
      argv.join(' '),
    );
    rmSync(bad.repo, { recursive: true, force: true });
  }

  // {primaryRoot} names the main working tree in every layout Git supports for it, and the root path is substituted literally.
  const printRoot = [check('root', node('-e', 'process.stdout.write(process.argv[1])', '{primaryRoot}'))];
  const rootOf = async (project) => {
    const { out } = await verify(project, '--base', git(project, 'rev-parse', 'HEAD'), '--tier', 'job', '--no-stamp');
    return out.results[0].status === 'passed' ? resolve(out.results[0].stdoutTail) : out.results[0];
  };

  const separate = join(temp, 'separate');
  initRepository(separate, ['--separate-git-dir', join(temp, 'separate.git')]);
  git(separate, 'config', 'user.email', 't@example.invalid');
  git(separate, 'config', 'user.name', 'T');
  write(separate, '.factory/verification.json', file(printRoot));
  git(separate, 'add', '-A');
  git(separate, 'commit', '-qm', 'base');
  git(separate, 'worktree', 'add', '-q', '--detach', join(temp, 'separate-linked'));
  assert.equal(await rootOf(separate), separate, 'a --separate-git-dir checkout');
  const separateLinked = await rootOf(join(temp, 'separate-linked'));
  assert.equal(
    separateLinked.status,
    'refused',
    'Git keeps no pointer from the git directory back to a primary working tree, so a wrong path is never guessed',
  );
  assert.match(separateLinked.message, /cannot be derived/u);

  const inner = makeRepo('inner', printRoot);
  const outer = join(temp, 'outer');
  newRepository(outer);
  git(outer, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', inner.repo, 'sub');
  git(join(outer, 'sub'), 'config', 'core.fsmonitor', 'false');
  git(outer, 'commit', '-qm', 'add submodule');
  assert.equal(await rootOf(join(outer, 'sub')), join(outer, 'sub'), 'a submodule checkout');

  const bare = join(temp, 'bare.git');
  cloneRepository(inner.repo, bare, ['--bare']);
  git(bare, 'worktree', 'add', '-q', '--detach', join(temp, 'bare-linked'), 'HEAD');
  const refused = await rootOf(join(temp, 'bare-linked'));
  assert.equal(refused.status, 'refused', 'a bare repository has no primary working tree');
  assert.match(refused.message, /bare/u);

  // "$&", "$$", "$`" and "$'" in the root would be expanded by String.replace.
  const dollars = makeRepo("dollar-$&-$$-$`-$'", printRoot);
  assert.equal(await rootOf(dollars.repo), dollars.repo, 'a root path with replacement patterns');

  // A `covers` or `platforms` value that would never select the check is refused, naming the row and the right form.
  const unusable = [
    ['glob', { covers: ['src/**'] }, /src\/\*\*.*`src\/`/u],
    ['directory', { covers: ['src'] }, /`src\/`/u],
    ['absolute', { covers: ['/src/a.js'] }, /project-relative/u],
    ['outside', { covers: ['../a.js'] }, /project-relative/u],
    ['platform', { platforms: ['ubuntu'] }, /ubuntu.*linux/u],
    ['file-as-directory', { covers: ['src/a.js/'] }, /write `src\/a\.js`/u],
  ];
  for (const [name, extra, form] of unusable) {
    const bad = makeRepo(`unusable-${name}`, [check('row-id', node('-e', ''), extra)], [], { 'src/a.js': 'a\n' });
    const { out } = await verify(bad.repo, '--base', bad.head, '--tier', 'job', '--no-stamp');
    assert.equal(out.code, 'verification-invalid', name);
    assert.match(out.message, /row-id/u, name);
    assert.match(out.message, form, name);
  }
  const usable = makeRepo(
    'usable',
    [check('row-id', node('-e', ''), { covers: ['src/', 'src/a.js', 'not-there.md', 'app/[id]/page.js'] })],
    [],
    { 'src/a.js': 'a\n', 'app/[id]/page.js': 'p\n' },
  );
  assert.equal((await verify(usable.repo, '--base', usable.head, '--tier', 'job', '--no-stamp')).status, 0);
  // Git, not the checkout, says what a path is: a submodule and a tracked link to a directory are listed by their exact path, and an untracked directory is no path.
  const typed = makeRepo('git-kinds', [check('row-id', node('-e', ''), { covers: ['vendor/lib', 'later'] })], [], {
    'src/a.js': 'a\n',
  });
  git(typed.repo, 'update-index', '--add', '--cacheinfo', `160000,${typed.head},vendor/lib`);
  git(typed.repo, 'commit', '-qm', 'submodule');
  mkdirSync(join(typed.repo, 'vendor/lib'), { recursive: true });
  mkdirSync(join(typed.repo, 'later'), { recursive: true });
  writeFileSync(join(typed.repo, 'later/x'), 'x\n');
  const kinds = await verify(typed.repo, '--base', typed.head, '--tier', 'job', '--no-stamp');
  assert.equal(kinds.status, 0, kinds.out.message);
  assert.equal(kinds.out.results[0].status, 'passed', 'the submodule path selects its check');
  // The same submodule with a trailing `/` would never select its check.
  const kindsManifest = join(typed.repo, '.factory/verification.json');
  writeFileSync(kindsManifest, readFileSync(kindsManifest, 'utf8').replace('"vendor/lib"', '"vendor/lib/"'));
  const slashed = await verify(typed.repo, '--base', typed.head, '--tier', 'job', '--no-stamp');
  assert.match(slashed.out.message ?? '', /write `vendor\/lib`/u, 'a submodule named as a directory');
  // A tree whose directory list is longer than a small output limit is still read whole.
  const large = makeRepo('large', [check('row-id', node('-e', ''), { covers: ['src'] })], [], { 'src/a.js': 'a\n' });
  const sub = git(large.repo, 'rev-parse', 'HEAD:src');
  const entries = Array.from({ length: 5000 }, (_, i) => `040000 tree ${sub}\ta${String(i).padStart(240, '0')}\n`);
  const tree = execFileSync('git', ['mktree'], {
    cwd: large.repo,
    encoding: 'utf8',
    input: `${git(large.repo, 'ls-tree', 'HEAD')}\n${entries.join('')}`,
  }).trim();
  git(large.repo, 'update-ref', 'HEAD', git(large.repo, 'commit-tree', '-m', 'large', tree));
  const listed = await verify(large.repo, '--base', 'HEAD', '--tier', 'job', '--no-stamp');
  assert.match(listed.out.message ?? '', /write `src\/`/u, 'a directory in a large tree');
  // A route file's row stays valid after the file is removed.
  git(usable.repo, 'rm', '-q', 'app/[id]/page.js');
  git(usable.repo, 'commit', '-qm', 'remove the route');
  assert.equal((await verify(usable.repo, '--base', 'HEAD', '--tier', 'job', '--no-stamp')).status, 0);

  // The branch that corrects such a value verifies itself and gets its stamp. Until the base has the correction, a row the base cannot select runs.
  const correcting = makeRepo(
    'correcting',
    [
      check('bad-covers', node('-e', ''), { covers: ['src'] }),
      check('bad-platform', node('-e', ''), { platforms: ['ubuntu'] }),
      check('narrowed', node('-e', ''), { covers: ['src/'] }),
    ],
    [],
    { 'src/a.js': 'a\n' },
  );
  git(correcting.repo, 'update-ref', 'refs/remotes/origin/main', correcting.head);
  const manifest = join(correcting.repo, '.factory/verification.json');
  const corrected = JSON.parse(readFileSync(manifest, 'utf8'));
  corrected.checks[0].covers = ['src/'];
  corrected.checks[1].platforms = [process.platform];
  writeFileSync(manifest, JSON.stringify(corrected));
  git(correcting.repo, 'commit', '-qam', 'correct the rows');
  const fixed = await verify(correcting.repo, '--tier', 'job');
  assert.equal(fixed.status, 0, fixed.out.message);
  assert.deepEqual(
    fixed.out.results.map(({ checkId, status }) => [checkId, status]),
    [
      ['bad-covers', 'passed'],
      ['bad-platform', 'passed'],
      ['narrowed', 'not run'],
    ],
  );
  assert.equal(fixed.out.stamp.written, true);
  const table = await cliResult(['--project', correcting.repo, '--base', correcting.head, '--table']);
  assert.equal(table.exitCode, 0, 'the table reads the corrected file too');
  // Without the correction the refusal says where to make it.
  git(correcting.repo, 'reset', '-q', '--hard', correcting.head);
  assert.match((await verify(correcting.repo, '--tier', 'job')).out.message, /correct it on this branch/u);
  const own = await verify(
    resolve(process.argv[2] || '.'),
    '--base',
    'HEAD',
    '--tier',
    'job',
    '--only',
    'no-such-check',
  );
  assert.equal(own.out.code, 'check-not-found', `this repository's verification file is accepted: ${own.out.message}`);

  // A run that ends on another commit than it started on vouches for neither: no stamp, and both commits named.
  const commit = ['git', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=none', 'commit', '-q', '--allow-empty'];
  const moving = makeRepo('moving', [check('moves', [...commit, '-m', 'moved'])]);
  git(moving.repo, 'update-ref', 'refs/remotes/origin/main', moving.head);
  const moved = await verify(moving.repo, '--tier', 'job');
  assert.equal(moved.out.code, 'stamp-withheld', JSON.stringify(moved.out.stamp));
  assert.equal(moved.status, 3);
  assert.equal(moved.out.stamp.written, false);
  for (const sha of [moving.head, git(moving.repo, 'rev-parse', 'HEAD')])
    assert.match(moved.out.stamp.reason, new RegExp(sha, 'u'));

  // A base that does not resolve, or gives no stamp, names the setting that changes the base branch.
  const setting = /git config isswf\.baseBranch <branch>/u;
  const lost = makeRepo('no-base', [check('row-id', node('-e', ''))]);
  git(lost.repo, 'branch', '-qm', 'trunk');
  const unresolved = await verify(lost.repo, '--tier', 'job');
  assert.equal(unresolved.out.code, 'base-not-found');
  assert.match(unresolved.out.message, setting);
  const uncovered = await verify(lost.repo, '--base', lost.head, '--tier', 'job');
  assert.equal(uncovered.out.code, 'base-gives-no-stamp');
  assert.match(uncovered.out.message, setting);

  // A check with `counts` gets a list of the `node` checks before it, each started with that module preloaded and a log of its own.
  // The environment is fixed here, so a counter that already watches this test does not reach the fixture's runs.
  const clean = { ...process.env, NODE_OPTIONS: '--no-warnings' };
  for (const name of ['ISSWF_SPAWN_LOG', 'ISSWF_VERIFY_COUNTS', 'ISSWF_VERIFY_PRELOAD']) delete clean[name];
  const counter = `import { appendFileSync } from 'node:fs';
if (process.env.ISSWF_SPAWN_LOG) appendFileSync(process.env.ISSWF_SPAWN_LOG, 'own\\n');
`;
  const probe = (name) =>
    node(
      '-e',
      `require('fs').writeFileSync('${name}.json', JSON.stringify({ options: process.env.NODE_OPTIONS ?? '', log: process.env.ISSWF_SPAWN_LOG ?? null, list: process.env.ISSWF_VERIFY_COUNTS ?? null }))`,
    );
  const reader = `import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const path = process.env.ISSWF_VERIFY_COUNTS;
const list = path ? JSON.parse(readFileSync(path, 'utf8')) : null;
const logs = Object.fromEntries((list?.checks ?? []).map((c) => [c.id, existsSync(c.log) ? readFileSync(c.log, 'utf8') : null]));
writeFileSync(process.argv[2] ?? 'seen.json', JSON.stringify({ path: path ?? null, list, logs, options: process.env.NODE_OPTIONS ?? '' }));
`;
  const countsReader = (extra = {}) => check('reader', node('tools/read.mjs'), { counts: 'tools/count.mjs', ...extra });
  const countFiles = { 'tools/count.mjs': counter, 'tools/read.mjs': reader };
  const written = (repo, name) => JSON.parse(readFileSync(join(repo, `${name}.json`), 'utf8'));

  // Spaces in the project path stay usable in the preload, and the caller's NODE_OPTIONS stays.
  const counted = makeRepo(
    'counted with spaces',
    [
      check('first', probe('first')),
      check('broken', node('-e', 'process.exit(3)')),
      check('other', ['git', '--version']),
      countsReader(),
      check('after', probe('after')),
    ],
    [],
    countFiles,
  );
  const countedRun = verifyProcessWith(clean, counted.repo, '--base', counted.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    countedRun.out.results.map(({ checkId, status }) => [checkId, status]),
    [
      ['first', 'passed'],
      ['broken', 'failed'],
      ['other', 'passed'],
      ['reader', 'passed'],
      ['after', 'passed'],
    ],
    'the results stay in the order of the file',
  );
  const seenList = written(counted.repo, 'seen');
  assert.ok(seenList.list, 'the field hands its check a list of the finished checks');
  assert.deepEqual(
    seenList.list.checks.map(({ id, status, argv }) => [id, status, argv[0]]),
    [
      ['first', 'passed', 'node'],
      ['broken', 'failed', 'node'],
    ],
  );
  assert.ok(seenList.list.checks.every(({ durationMs, timeoutSeconds }) => durationMs >= 0 && timeoutSeconds === 20));
  assert.deepEqual(seenList.logs, { first: 'own\n', broken: 'own\n' }, 'each check has a log of its own');
  const first = written(counted.repo, 'first');
  assert.ok(first.options.startsWith('--no-warnings --import=file:'), first.options);
  assert.ok(first.options.includes('counted%20with%20spaces/tools/count.mjs'), first.options);
  assert.equal(seenList.options, '--no-warnings', 'the check with the field is not preloaded');
  assert.deepEqual(written(counted.repo, 'after'), { options: '--no-warnings', log: null, list: null });
  assert.equal(existsSync(dirname(seenList.path)), false, 'the temporary folder is removed, also after a failure');

  // Several checks can have the field with the same module: each one gets the counted checks before it, and none of them is counted.
  const readerInto = (name) =>
    check(name, node('tools/read.mjs', `${name}.json`), { counts: 'tools/count.mjs', exclusive: true });
  const several = makeRepo(
    'counted-twice',
    [
      check('first', probe('first')),
      readerInto('early'),
      check('second', probe('second')),
      readerInto('late'),
      check('after', probe('after')),
    ],
    [],
    countFiles,
  );
  const severalRun = verifyProcessWith(clean, several.repo, '--base', several.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    severalRun.out.results?.map(({ status }) => status),
    ['passed', 'passed', 'passed', 'passed', 'passed'],
    severalRun.out.message,
  );
  const [early, late] = ['early', 'late'].map((name) => written(several.repo, name));
  assert.deepEqual(early.logs, { first: 'own\n' });
  assert.deepEqual(late.logs, { first: 'own\n', second: 'own\n' });
  assert.deepEqual([early.options, late.options], ['--no-warnings', '--no-warnings'], 'no reader is preloaded');
  assert.equal(written(several.repo, 'after').log, null, 'a check after the last reader is not counted');

  // What the module kept of a check, with no write permission, does not stop the run from ending, even when the reader ignores it.
  const locking = makeRepo('counted-locked', [check('one', node('-e', '')), readerInto('reader')], [], {
    ...countFiles,
    'tools/count.mjs': `import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const kept = join(dirname(process.env.ISSWF_SPAWN_LOG), 'kept');
mkdirSync(kept);
writeFileSync(join(kept, 'file'), '');
chmodSync(kept, 0o500);
`,
    'tools/read.mjs': '',
  });
  const lockingRun = verifyProcessWith(clean, locking.repo, '--base', locking.head, '--tier', 'job', '--no-stamp');
  assert.equal(lockingRun.out.ok, true, JSON.stringify(lockingRun.out));

  // A folder that cannot be removed costs a warning, not the results of the run. Here the reader takes it away first.
  const removing = makeRepo('counted-removed', [check('one', node('-e', '')), readerInto('reader')], [], {
    ...countFiles,
    'tools/read.mjs': `import { rmSync } from 'node:fs';
import { dirname } from 'node:path';
rmSync(dirname(process.env.ISSWF_VERIFY_COUNTS), { recursive: true });
`,
  });
  const removingRun = verifyProcessWith(clean, removing.repo, '--base', removing.head, '--tier', 'job', '--no-stamp');
  assert.deepEqual(
    removingRun.out.results?.map(({ status }) => status),
    ['passed', 'passed'],
    removingRun.out.message,
  );
  assert.match(removingRun.stderr, /isswf-counts-.* was not removed/u);

  // A run that does not start the field's check, and a project without the field, change no environment.
  for (const [name, checks, ...args] of [
    ['idle-only', [check('first', probe('first')), countsReader()], '--only', 'first'],
    ['idle-covers', [check('first', probe('first')), countsReader({ covers: ['nothing/'] })], '--tier', 'job'],
    ['no-field', [check('first', probe('first')), check('reader', node('tools/read.mjs'))], '--tier', 'job'],
  ]) {
    const idle = makeRepo(name, checks, [], countFiles);
    verifyProcessWith(clean, idle.repo, '--base', idle.head, ...args, '--no-stamp');
    assert.deepEqual(written(idle.repo, 'first'), { options: '--no-warnings', log: null, list: null }, name);
  }

  // A project that keeps its state in `.isswf/` uses the field with a counter of its own.
  const foreign = join(temp, 'foreign-counts');
  newRepository(foreign);
  for (const [path, text] of Object.entries(countFiles)) write(foreign, path, text);
  write(foreign, '.isswf/verification.json', file([check('first', node('-e', '')), countsReader()]));
  git(foreign, 'add', '-A');
  git(foreign, 'commit', '-qm', 'base');
  verifyProcessWith(clean, foreign, '--base', git(foreign, 'rev-parse', 'HEAD'), '--tier', 'job', '--no-stamp');
  assert.deepEqual(written(foreign, 'seen').logs, { first: 'own\n' });

  // A counted check can run the runner itself: an inner run with the field preloads its own module alone, one without keeps the outer one.
  const innerCounted = makeRepo('nested-inner', [check('first', probe('first')), countsReader()], [], countFiles);
  const plain = makeRepo('nested-plain', [check('first', probe('first'))]);
  const nest = [innerCounted, plain].map(
    ({ repo, head }) =>
      `spawnSync(process.execPath, ${JSON.stringify([runner, '--project', repo, '--base', head, '--tier', 'job', '--no-stamp'])});`,
  );
  const outerCounted = makeRepo('nested-outer', [check('nest', node('tools/nest.mjs')), countsReader()], [], {
    ...countFiles,
    'tools/nest.mjs': `import { spawnSync } from 'node:child_process';\n${nest.join('\n')}\n`,
  });
  verifyProcessWith(clean, outerCounted.repo, '--base', outerCounted.head, '--tier', 'job', '--no-stamp');
  const innerOptions = written(innerCounted.repo, 'first').options;
  assert.ok(innerOptions.includes('nested-inner/tools/count.mjs'), innerOptions);
  assert.ok(!innerOptions.includes('nested-outer'), innerOptions);
  assert.ok(written(plain.repo, 'first').options.includes('nested-outer/tools/count.mjs'));

  // An unusable value names its row and the reason; a module missing from the working tree counts nothing instead of failing every check.
  for (const [name, checks, reason] of [
    [
      'counts-type',
      [check('row-id', node('-e', ''), { counts: 5 })],
      /row-id: counts must be a project-relative path/u,
    ],
    ['counts-outside', [check('row-id', node('-e', ''), { counts: '../x.mjs' })], /row-id: counts must be/u],
    [
      'counts-absent',
      [check('row-id', node('-e', ''), { counts: 'tools/gone.mjs' })],
      /row-id: counts .* is not a file/u,
    ],
    [
      'counts-two-modules',
      [countsReader(), check('row-id', node('-e', ''), { counts: 'tools/read.mjs' })],
      /row-id: counts .* same module as reader/u,
    ],
  ]) {
    const unusable = makeRepo(name, checks, [], countFiles);
    const refusal = await verify(unusable.repo, '--base', unusable.head, '--tier', 'job', '--no-stamp');
    assert.equal(refusal.out.code, 'verification-invalid', name);
    assert.match(refusal.out.message, reason);
  }
  const renamedCounter = makeRepo('counts-moved', [check('first', probe('first')), countsReader()], [], countFiles);
  git(renamedCounter.repo, 'mv', 'tools/count.mjs', 'tools/count-two.mjs');
  write(
    renamedCounter.repo,
    '.factory/verification.json',
    file([check('first', probe('first')), countsReader({ counts: 'tools/count-two.mjs' })]),
  );
  git(renamedCounter.repo, 'commit', '-qam', 'rename the counter');
  const movedCounter = verifyProcessWith(
    clean,
    renamedCounter.repo,
    '--base',
    renamedCounter.head,
    '--tier',
    'job',
    '--no-stamp',
  );
  assert.deepEqual(statusOf(movedCounter.out), { first: 'passed', reader: 'passed' });
  assert.equal(written(renamedCounter.repo, 'seen').list, null);

  // The report of a tier run stays in the checkout's Git directory, so the failure is still known when the caller loses the output (issue #129).
  const failing = join(temp, 'kept-fails');
  const kept = makeRepo('kept', [
    check(
      'suite',
      node('-e', `if (require("node:fs").existsSync(${JSON.stringify(failing)})) throw Error("not ok 1 - lost test")`),
    ),
  ]);
  const saved = (gitDir, name) => {
    const path = join(gitDir, 'isswf/tier-reports', name);
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
  };
  const keptGit = join(kept.repo, '.git');
  const keptRun = (repo, ...args) => verify(repo, '--base', kept.head, ...args);
  await keptRun(kept.repo, '--only', 'suite');
  assert.equal(existsSync(join(keptGit, 'isswf/tier-reports')), false, 'a run of one check is no tier run');
  writeFileSync(failing, '');
  const keptFailure = await keptRun(kept.repo, '--tier', 'job', '--no-stamp');
  assert.equal(keptFailure.status, 1);
  assert.deepEqual(saved(keptGit, 'job-failed.json'), keptFailure.out);
  assert.match(saved(keptGit, 'job-failed.json').results[0].stderrTail, /not ok 1 - lost test/u);
  assert.equal(saved(keptGit, 'job.json'), undefined);
  assert.match(keptFailure.stderr, /isswf[\\/]tier-reports[\\/]job-failed\.json/u, 'the run says where its report is');
  rmSync(failing);
  const keptPass = await keptRun(kept.repo, '--tier', 'job', '--no-stamp');
  assert.deepEqual([keptPass.status, keptPass.stderr], [0, '']);
  assert.deepEqual(saved(keptGit, 'job.json'), keptPass.out);
  assert.deepEqual(saved(keptGit, 'job-failed.json'), keptFailure.out, 'a passing repeat keeps the lost failure');
  // Two worktrees that verify at once do not write the same file, and the tiers do not either.
  const keptLinked = join(temp, 'kept-linked');
  git(kept.repo, 'worktree', 'add', '-q', '--detach', keptLinked);
  const linkedPass = await keptRun(keptLinked, '--tier', 'initiative', '--no-stamp');
  assert.deepEqual(saved(join(keptGit, 'worktrees/kept-linked'), 'initiative.json'), linkedPass.out);
  assert.equal(saved(keptGit, 'initiative.json'), undefined);
  // A report that cannot be written changes nothing else.
  rmSync(join(keptGit, 'isswf/tier-reports'), { recursive: true });
  writeFileSync(join(keptGit, 'isswf/tier-reports'), 'not a directory');
  const unsaved = await keptRun(kept.repo, '--tier', 'job', '--no-stamp');
  assert.deepEqual([unsaved.status, unsaved.out.ok, statusOf(unsaved.out)], [0, true, { suite: 'passed' }]);
  assert.match(unsaved.stderr, /could not save the report/u);

  console.log('PASS isswf-verify statuses, tiers, base-read file, bounded output and refusals');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
