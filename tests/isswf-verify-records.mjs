import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  check,
  file,
  git,
  makeRepo,
  node,
  recorded,
  runner,
  sha256,
  statusOf,
  temp,
  verify,
  verifyProcess,
  write,
} from './support/verify-fixture.mjs';

try {
  // --record writes the close record for an initiative: the whole suite, ci-cost checks included, at the verified head.
  const closing = makeRepo(
    'closing',
    [
      check('job-one', node('-e', '')),
      check('init-one', node('-e', ''), { cost: 'initiative' }),
      check('ci-one', node('-e', ''), { cost: 'ci' }),
      check('elsewhere', node('-e', ''), { platforms: ['aix'] }),
    ],
    [],
    { '.factory/initiatives/I0001/plan.md': '# I0001: x\n' },
  );
  const recordPath = join(closing.repo, '.factory/initiatives/I0001/close-verification.json');
  const closed = await verify(closing.repo, '--base', closing.head, '--tier', 'initiative', '--record', 'I0001');
  assert.equal(closed.status, 1, 'a record with a check that did not run exits non-zero');
  assert.match(closed.stderr, /elsewhere/u);
  assert.equal(closed.out.record, '.factory/initiatives/I0001/close-verification.json');
  assert.deepEqual(statusOf(closed.out), {
    'job-one': 'passed',
    'init-one': 'passed',
    'ci-one': 'passed',
    elsewhere: 'not run',
  });
  assert.deepEqual(JSON.parse(readFileSync(recordPath, 'utf8')), {
    schema: 'isswf.close-verification',
    schemaVersion: 1,
    source: 'local',
    initiative: 'I0001',
    head: closing.head,
    verificationSha256: sha256(git(closing.repo, 'show', 'HEAD:.factory/verification.json') + '\n'),
    checks: [
      { id: 'job-one', status: 'passed' },
      { id: 'init-one', status: 'passed' },
      { id: 'ci-one', status: 'passed' },
      { id: 'elsewhere', status: 'not run' },
    ],
  });
  // A rerun over the uncommitted record leaves no stamp, so it is no pass; once the record is committed the rerun stamps, and a failed check is recorded as failed.
  const rerun = await verify(closing.repo, '--base', closing.head, '--tier', 'initiative', '--record', 'I0001');
  assert.deepEqual([rerun.out.ok, rerun.out.code], [false, 'stamp-withheld']);
  git(closing.repo, 'add', '-A');
  git(closing.repo, 'commit', '-qm', 'record');
  assert.equal(
    (await verify(closing.repo, '--base', closing.head, '--tier', 'initiative', '--record', 'I0001')).out.ok,
    true,
  );
  const failing = makeRepo('closing-failed', [check('bad', node('-e', 'process.exit(1)'), { cost: 'ci' })], [], {
    '.factory/initiatives/I0001/plan.md': '# I0001: x\n',
  });
  const failed = await verify(failing.repo, '--base', failing.head, '--tier', 'initiative', '--record', 'I0001');
  assert.equal(failed.status, 1);
  assert.deepEqual(
    JSON.parse(readFileSync(join(failing.repo, '.factory/initiatives/I0001/close-verification.json'), 'utf8')).checks,
    [{ id: 'bad', status: 'failed' }],
  );
  // A retired test whose row the candidate dropped is recorded as `not run`, never `passed`: the run exits 1 and names it, because the close gate refuses the record.
  const retiredClose = makeRepo(
    'closing-retired',
    [check('gone', node('tests/isswf-gone.mjs', '.'), { cost: 'initiative' }), check('kept', node('-e', ''))],
    [],
    { 'tests/isswf-gone.mjs': 'x', '.factory/initiatives/I0001/plan.md': '# I0001: x\n' },
  );
  rmSync(join(retiredClose.repo, 'tests/isswf-gone.mjs'), { force: true });
  write(retiredClose.repo, '.factory/verification.json', file([check('kept', node('-e', ''))]));
  git(retiredClose.repo, 'commit', '-qam', 'retire the test and its row');
  const retiredRecord = await verify(
    retiredClose.repo,
    '--base',
    retiredClose.head,
    '--tier',
    'initiative',
    '--record',
    'I0001',
  );
  assert.equal(retiredRecord.status, 1);
  assert.match(retiredRecord.stderr, /did not run: gone/u);
  assert.deepEqual(
    JSON.parse(readFileSync(join(retiredClose.repo, '.factory/initiatives/I0001/close-verification.json'), 'utf8'))
      .checks,
    [
      { id: 'gone', status: 'not run' },
      { id: 'kept', status: 'passed' },
    ],
  );
  // Without --record the run writes nothing and ci-cost checks stay out of the initiative tier.
  const unrecorded = makeRepo('closing-plain', [check('ci-one', node('-e', ''), { cost: 'ci' })], [], {
    '.factory/initiatives/I0001/plan.md': '# I0001: x\n',
  });
  assert.deepEqual(statusOf((await verify(unrecorded.repo, '--base', unrecorded.head, '--tier', 'initiative')).out), {
    'ci-one': 'not run',
  });
  assert.equal(existsSync(join(unrecorded.repo, '.factory/initiatives/I0001/close-verification.json')), false);
  // Refusals write nothing: the wrong tier, a malformed or unknown initiative, a dirty tree outside the initiatives and a stale manifest.
  for (const [label, args, code] of [
    ['job tier', ['--tier', 'job', '--record', 'I0001'], 'record-needs-initiative-tier'],
    ['only', ['--only', 'ci-one', '--record', 'I0001'], 'record-needs-initiative-tier'],
    ['id', ['--tier', 'initiative', '--record', '../I0001'], 'invalid-initiative'],
    ['unknown', ['--tier', 'initiative', '--record', 'I0002'], 'initiative-not-found'],
  ]) {
    const refused = await verify(unrecorded.repo, '--base', unrecorded.head, ...args);
    assert.deepEqual([refused.status, refused.out.code], [1, code], label);
  }
  assert.equal(
    (
      await verify(
        unrecorded.repo,
        '--base',
        unrecorded.head,
        '--tier',
        'initiative',
        '--record',
        'I0001',
        '--allow-stale',
      )
    ).out.code,
    'record-needs-initiative-tier',
    '--allow-stale would record a stale manifest',
  );
  // An untracked file belongs to the operator and does not block a record; a tracked change outside the initiatives does.
  const tracked = makeRepo('closing-dirty', [check('ok', node('-e', ''))], [], {
    'tools/t.txt': 'one',
    '.factory/initiatives/I0001/plan.md': '# I0001: x\n',
  });
  write(tracked.repo, 'tools/untracked.txt', 'x');
  const untrackedRun = await verify(tracked.repo, '--base', tracked.head, '--tier', 'initiative', '--record', 'I0001');
  assert.equal(
    untrackedRun.out.record,
    '.factory/initiatives/I0001/close-verification.json',
    'untracked files do not block the record',
  );
  assert.equal(untrackedRun.out.code, 'stamp-withheld', 'but the dirty tree leaves no stamp');
  write(tracked.repo, 'tools/t.txt', 'two');
  const dirtyRun = await verify(tracked.repo, '--base', tracked.head, '--tier', 'initiative', '--record', 'I0001');
  assert.deepEqual([dirtyRun.status, dirtyRun.out.code], [1, 'dirty-tree']);
  write(tracked.repo, 'tools/t.txt', 'one');
  rmSync(join(tracked.repo, '.factory/initiatives/I0001/close-verification.json'));
  write(tracked.repo, '.factory/initiatives/I0001/plan.md', '# I0001: y\n');
  assert.equal(
    (await verify(tracked.repo, '--base', tracked.head, '--tier', 'initiative', '--record', 'I0001')).out.record,
    '.factory/initiatives/I0001/close-verification.json',
    'a changed record file does not block',
  );
  // A run that ends on another commit records neither: no close record, with or without a stamp to withhold.
  const commit = ['git', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=none', 'commit', '-q', '--allow-empty'];
  const moving = makeRepo('closing-moved', [check('moves', [...commit, '-m', 'moved'])], [], {
    '.factory/initiatives/I0001/plan.md': '# I0001: x\n',
  });
  for (const extra of [[], ['--no-stamp']]) {
    const moved = await verify(
      moving.repo,
      '--base',
      moving.head,
      '--tier',
      'initiative',
      '--record',
      'I0001',
      ...extra,
    );
    assert.deepEqual([moved.status, moved.out.code, moved.out.record], [3, 'stamp-withheld', undefined]);
    assert.match(moved.out.message, /no close record.*HEAD moved/u);
    assert.equal(existsSync(join(moving.repo, '.factory/initiatives/I0001/close-verification.json')), false);
  }
  // A stale manifest is refused before any check runs, so a stale record run costs nothing.
  const staleRecord = makeRepo(
    'closing-stale',
    [check('ok', node('-e', 'require("fs").writeFileSync("ran.txt", "x")'))],
    [recorded('tools/a.txt')],
    { 'tools/a.txt': 'two', '.factory/initiatives/I0001/plan.md': '# I0001: x\n' },
  );
  const staleRun = await verify(
    staleRecord.repo,
    '--base',
    staleRecord.head,
    '--tier',
    'initiative',
    '--record',
    'I0001',
  );
  assert.deepEqual([staleRun.status, staleRun.out.code, staleRun.out.results], [2, 'stale', []]);
  assert.equal(existsSync(join(staleRecord.repo, 'ran.txt')), false, 'no check ran');
  assert.equal(existsSync(join(staleRecord.repo, '.factory/initiatives/I0001/close-verification.json')), false);
  assert.equal(existsSync(join(unrecorded.repo, '.factory/initiatives/I0001/close-verification.json')), false);

  // A clean tier run whose checks all passed (or are skipped for the platform) leaves one stamp per head in the store shared by the worktrees; stdout keeps its shape.
  const stampPath = (repo, sha) => {
    const common = git(repo, 'rev-parse', '--git-common-dir');
    return join(resolve(repo, common), 'isswf', 'verification-stamps', `${sha}.json`);
  };
  const stamped = makeRepo('stamp', [
    check('ok', node('-e', '')),
    check('elsewhere', node('-e', 'process.exit(1)'), { platforms: ['aix'] }),
    check('ci-only', node('-e', 'process.exit(1)'), { cost: 'ci' }),
  ]);
  git(stamped.repo, 'update-ref', 'refs/remotes/origin/main', stamped.head);
  const stampRun = await verify(stamped.repo, '--base', stamped.head, '--tier', 'job');
  assert.equal(stampRun.status, 0);
  assert.deepEqual(stampRun.out.stamp, { written: true }, 'the JSON says the stamp was written');
  assert.equal(stampRun.out.code, undefined);
  assert.deepEqual(JSON.parse(readFileSync(stampPath(stamped.repo, stamped.head), 'utf8')), {
    candidate: stamped.head,
    tree: git(stamped.repo, 'rev-parse', 'HEAD^{tree}'),
    platform: process.platform,
    tier: 'job',
    base: stamped.head,
    verificationSha256: sha256(git(stamped.repo, 'show', 'HEAD:.factory/verification.json') + '\n'),
    checks: [
      { id: 'ok', status: 'passed' },
      { id: 'elsewhere', status: 'not run' },
      { id: 'ci-only', status: 'not run' },
    ],
  });
  assert.equal((await verify(stamped.repo, '--base', stamped.head, '--tier', 'initiative')).status, 0);
  assert.equal(JSON.parse(readFileSync(stampPath(stamped.repo, stamped.head), 'utf8')).tier, 'initiative');

  // A check the job tier leaves out because no changed path is under its covers does not block the stamp; the stamp lists it as not run.
  const narrowedRepo = makeRepo(
    'stamp-covers',
    [check('docs', node('-e', ''), { covers: ['docs/'] }), check('tool', node('-e', ''), { covers: ['tools/'] })],
    [],
    { 'tools/a.txt': 'one' },
  );
  git(narrowedRepo.repo, 'update-ref', 'refs/remotes/origin/main', narrowedRepo.head);
  write(narrowedRepo.repo, 'docs/a.md', 'x');
  git(narrowedRepo.repo, 'add', '-A');
  git(narrowedRepo.repo, 'commit', '-qm', 'docs');
  const narrowedHead = git(narrowedRepo.repo, 'rev-parse', 'HEAD');
  assert.equal((await verify(narrowedRepo.repo, '--base', narrowedRepo.head, '--tier', 'job')).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(stampPath(narrowedRepo.repo, narrowedHead), 'utf8')).checks, [
    { id: 'docs', status: 'passed' },
    { id: 'tool', status: 'not run' },
  ]);

  // A job-tier stamp vouches only for a run against the default base (the merge base with origin/main) or an ancestor of it: a narrower base such as HEAD selects no check at all.
  // A stamp is wanted from every job-tier run, so such a base is refused before any check starts; `--no-stamp` says none is wanted.
  const marker = join(temp, 'stamp-narrow-ran.txt');
  const narrow = makeRepo(
    'stamp-narrow',
    [check('ok', node('-e', `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "")`))],
    [],
    { 'tools/a.txt': 'one' },
  );
  git(narrow.repo, 'update-ref', 'refs/remotes/origin/main', narrow.head);
  write(narrow.repo, 'docs/a.md', 'x');
  git(narrow.repo, 'add', '-A');
  git(narrow.repo, 'commit', '-qm', 'docs');
  const narrowHead = git(narrow.repo, 'rev-parse', 'HEAD');
  const headBase = await verify(narrow.repo, '--base', 'HEAD', '--tier', 'job');
  assert.deepEqual([headBase.status, headBase.out.code, headBase.out.results], [1, 'base-gives-no-stamp', undefined]);
  assert.match(headBase.out.message, /run without --base.*--no-stamp/su);
  assert.equal(existsSync(marker), false, 'the refusal comes before any check runs');
  const unwanted = await verify(narrow.repo, '--base', 'HEAD', '--tier', 'job', '--no-stamp');
  assert.deepEqual([unwanted.status, statusOf(unwanted.out)], [0, { ok: 'passed' }]);
  assert.equal(existsSync(marker), true);
  assert.equal(existsSync(stampPath(narrow.repo, narrowHead)), false, '--no-stamp writes no stamp');
  assert.doesNotMatch(unwanted.stderr, /no verification stamp/u, 'a stamp nobody wanted is not reported as withheld');
  assert.deepEqual([unwanted.out.stamp, unwanted.out.code], [undefined, undefined], '--no-stamp keeps its meaning');
  assert.equal((await verify(narrow.repo, '--tier', 'job', '--no-stamp')).status, 0);
  assert.equal(
    existsSync(stampPath(narrow.repo, narrowHead)),
    false,
    '--no-stamp writes no stamp against the default base either',
  );
  assert.equal((await verify(narrow.repo, '--tier', 'job')).status, 0);
  assert.equal(
    JSON.parse(readFileSync(stampPath(narrow.repo, narrowHead), 'utf8')).base,
    narrow.head,
    'the default base is recorded',
  );
  // An ancestor of the default base still gives a stamp, and the initiative tier and `--only` take any base.
  assert.equal((await verify(narrow.repo, '--base', narrow.head, '--tier', 'job')).status, 0);
  assert.equal((await verify(narrow.repo, '--base', 'HEAD', '--tier', 'initiative')).status, 0);
  assert.equal((await verify(narrow.repo, '--base', 'HEAD', '--only', 'ok')).status, 0);
  const noOrigin = makeRepo('stamp-no-origin', [check('ok', node('-e', ''))]);
  assert.equal(
    (await verify(noOrigin.repo, '--base', noOrigin.head, '--tier', 'job')).out.code,
    'base-gives-no-stamp',
    'no default base, no job stamp',
  );
  assert.equal(existsSync(stampPath(noOrigin.repo, noOrigin.head)), false);

  // The default base and a job stamp follow `isswf.baseBranch`.
  const configuredStamp = makeRepo('stamp-configured', [check('ok', node('-e', ''))]);
  git(configuredStamp.repo, 'update-ref', 'refs/remotes/origin/develop', configuredStamp.head);
  git(configuredStamp.repo, 'config', 'isswf.baseBranch', 'develop');
  const configuredRun = await verify(configuredStamp.repo, '--tier', 'job');
  assert.equal(configuredRun.status, 0);
  assert.equal(configuredRun.out.base, configuredStamp.head);
  assert.equal(
    JSON.parse(readFileSync(stampPath(configuredStamp.repo, configuredStamp.head), 'utf8')).base,
    configuredStamp.head,
  );

  // A run whose checks passed but that cannot vouch for the tree reports what withheld the stamp, so it is not mistaken for a stamped run.
  const unstamped = async (label, repo, head, ...args) => {
    // The head is the default base here, so only the named condition can withhold the stamp.
    git(repo, 'update-ref', 'refs/remotes/origin/main', head);
    const run = await verify(repo, '--base', head, ...args);
    assert.equal(existsSync(stampPath(repo, head)), false, label);
    assert.doesNotMatch(run.stderr, /default base/u, `${label}: not withheld for the base`);
    return run;
  };
  const failing2 = makeRepo('stamp-failed', [check('ok', node('-e', '')), check('bad', node('-e', 'process.exit(1)'))]);
  const failedStampRun = await unstamped('failed check', failing2.repo, failing2.head, '--tier', 'job');
  assert.deepEqual(
    [failedStampRun.status, failedStampRun.out.stamp.written, failedStampRun.out.code],
    [1, false, undefined],
    'a failed check keeps exit 1; the stamp section still says none was written',
  );
  assert.match(failedStampRun.out.stamp.reason, /check that failed or did not run/u);
  const ran = join(temp, 'stamp-dirty-ran.txt');
  const dirty2 = makeRepo('stamp-dirty', [
    check('ok', node('-e', `require("node:fs").writeFileSync(${JSON.stringify(ran)}, "")`)),
  ]);
  write(dirty2.repo, 'untracked.txt', 'x');
  const dirtyStampRun = await unstamped('dirty tree', dirty2.repo, dirty2.head, '--tier', 'job');
  assert.deepEqual(
    [dirtyStampRun.status, dirtyStampRun.out.ok, dirtyStampRun.out.code, dirtyStampRun.out.stamp.written],
    [3, false, 'stamp-withheld', false],
    'a run whose checks pass but whose stamp is withheld is not a pass',
  );
  assert.match(dirtyStampRun.out.stamp.reason, /^the working tree has changes \(tracked or untracked\)/u);
  assert.match(dirtyStampRun.out.message, /no verification stamp was written/u);
  assert.equal(dirtyStampRun.out.results[0].status, 'passed', 'the check results still print');
  assert.match(
    dirtyStampRun.stderr,
    /no verification stamp written: the working tree has changes \(tracked or untracked\)/u,
  );
  const unknown2 = makeRepo('stamp-unknown', [check('ok', node('-e', ''))]);
  write(unknown2.repo, '.git/index', 'not an index');
  const unknownStampRun = await unstamped('unknown tree', unknown2.repo, unknown2.head, '--tier', 'job');
  assert.match(unknownStampRun.stderr, /no verification stamp written: the working tree state could not be read/u);
  assert.deepEqual([unknownStampRun.status, unknownStampRun.out.code], [3, 'stamp-withheld']);
  const only = makeRepo('stamp-only', [check('ok', node('-e', '')), check('other', node('-e', ''))]);
  const onlyRun = await unstamped('--only', only.repo, only.head, '--only', 'ok');
  assert.doesNotMatch(onlyRun.stderr, /no verification stamp/u, '--only asks for one check, not a stamp');
  assert.deepEqual(
    [onlyRun.status, onlyRun.out.stamp, onlyRun.out.code],
    [0, undefined, undefined],
    '--only keeps its meaning',
  );
  const stale2 = makeRepo('stamp-stale', [check('ok', node('-e', ''))], [recorded('tools/a.txt')], {
    'tools/a.txt': 'two',
  });
  await unstamped('stale manifest', stale2.repo, stale2.head, '--tier', 'job');
  const staleAllowed = await unstamped(
    'stale manifest with --allow-stale',
    stale2.repo,
    stale2.head,
    '--tier',
    'job',
    '--allow-stale',
  );
  assert.deepEqual(
    [staleAllowed.status, staleAllowed.out.code, staleAllowed.out.ok],
    [3, 'stamp-withheld', false],
    '--allow-stale keeps the checks running but the withheld stamp is not a pass',
  );
  assert.match(staleAllowed.stderr, /no verification stamp written: verification\.json is stale/u);

  // A stamp that a condition known before the checks withholds is announced before the first check starts, so nobody waits for checks that cannot stamp.
  assert.match(unknownStampRun.stderr, /will write no verification stamp: the working tree state could not be read/u);
  assert.match(staleAllowed.stderr, /will write no verification stamp: verification\.json is stale/u);
  assert.equal(configuredRun.stderr, '', 'a clean tree gives no warning');
  const { cliResult } = await import(pathToFileURL(runner));
  const announced = async (...args) => {
    rmSync(ran);
    const lines = [];
    await cliResult(['--project', dirty2.repo, '--base', dirty2.head, ...args], {
      warn: (line) => {
        if (!existsSync(ran)) lines.push(line);
      },
    });
    assert.equal(existsSync(ran), true, 'the check still runs');
    return lines.join('\n');
  };
  assert.match(
    await announced('--tier', 'job'),
    /will write no verification stamp: the working tree has changes \(tracked or untracked\)/u,
  );
  assert.equal(await announced('--tier', 'job', '--no-stamp'), '', '--no-stamp wants no stamp');
  assert.equal(await announced('--only', 'ok'), '', '--only wants no stamp');

  // A linked worktree writes to the store of the main repository, so either checkout finds it.
  const linkedDir = join(temp, 'stamp-linked');
  git(stamped.repo, 'worktree', 'add', '-q', '-b', 'w', linkedDir);
  git(linkedDir, 'config', 'user.email', 't@example.invalid');
  git(linkedDir, 'config', 'user.name', 'T');
  write(linkedDir, 'tools/new.txt', 'n');
  git(linkedDir, 'add', '-A');
  git(linkedDir, 'commit', '-qm', 'w');
  const linkedHead = git(linkedDir, 'rev-parse', 'HEAD');
  assert.equal((await verify(linkedDir, '--base', stamped.head, '--tier', 'job')).status, 0);
  assert.ok(existsSync(stampPath(stamped.repo, linkedHead)), 'the main checkout sees the stamp of the linked worktree');

  // On win32 the initiative tier says up front which checks cannot run there and how to record the CI route; other platforms and tiers say nothing.
  const { platformNotice } = await import(pathToFileURL(runner));
  const gated = [
    check('quality', node('-e', '0'), { platforms: ['linux'], cost: 'initiative' }),
    check('dead', node('-e', '0'), { platforms: ['linux'], cost: 'initiative' }),
    check('unit', node('-e', '0'), { platforms: ['linux', 'win32'] }),
  ];
  const notice = platformNotice({ selected: gated, costs: ['job', 'initiative'], platform: 'win32' });
  assert.match(notice ?? '', /quality, dead/u);
  assert.match(notice, /not run/u);
  assert.match(notice, /source.*ci/u);
  assert.match(notice, /runUrl/u);
  assert.match(notice, /close-verification.json/u);
  assert.match(notice, /schemaVersion 1/u);
  assert.match(notice, /source "ci"/u);
  assert.doesNotMatch(notice, /docs\//u, 'the notice names no repo-relative path');
  assert.doesNotMatch(notice, /check-quality|dead-code/u, 'the notice names only the manifest checks');
  assert.equal(platformNotice({ selected: gated, costs: ['job', 'initiative'], platform: 'linux' }), undefined);
  assert.equal(platformNotice({ selected: gated, costs: ['job'], platform: 'win32' }), undefined);

  // Through the CLI: a platform-limited initiative check puts the notice on stderr on win32 only, and stdout stays one JSON document.
  const limited = makeRepo('platform-limited', [
    check('only-elsewhere', node('-e', '0'), { platforms: ['aix'], cost: 'initiative' }),
  ]);
  const cli = verifyProcess(limited.repo, '--base', limited.head, '--tier', 'initiative');
  if (process.platform === 'win32') {
    assert.match(cli.stderr, /not run.*only-elsewhere|only-elsewhere.*not run/su);
    assert.match(cli.stderr, /schemaVersion 1/u);
    assert.match(cli.stderr, /source "ci"/u);
    assert.doesNotMatch(cli.stderr, /docs\//u);
  } else assert.equal(cli.stderr, '');
  assert.equal(cli.out.results[0].status, 'not run');

  // The notice is written while the checks still run, not held until the end: with a check that takes a while, it arrives well before the process exits.
  if (process.platform === 'win32') {
    const slow = makeRepo('platform-limited-slow', [
      check('only-elsewhere', node('-e', '0'), { platforms: ['aix'], cost: 'initiative' }),
      check('slow', node('-e', 'setTimeout(() => {}, 2000)'), { cost: 'initiative' }),
    ]);
    const child = spawn(
      process.execPath,
      [runner, '--project', slow.repo, '--base', slow.head, '--tier', 'initiative'],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let noticeAt;
    child.stderr.on('data', () => {
      noticeAt ??= Date.now();
    });
    child.stdout.resume();
    await new Promise((done) => child.on('close', done));
    const closedAt = Date.now();
    assert.ok(
      noticeAt !== undefined && closedAt - noticeAt > 1000,
      'the notice reaches stderr while the slow check is still running',
    );
  }

  // A coded refusal through the real command: exit 1 with the JSON refusal on stdout and nothing on stderr.
  const refused = verifyProcess(limited.repo, '--jobs', '0');
  assert.equal(refused.status, 1);
  assert.equal(refused.out.code, 'invalid-jobs');
  assert.equal(refused.stderr, '');

  console.log('PASS isswf-verify close records, stamps and the platform notice');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
