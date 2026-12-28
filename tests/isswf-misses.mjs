import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const cli = join(source, 'tools/isswf-misses.mjs');
const { detectMisses, squashIntegratedJobs } = await import(
  pathToFileURL(join(source, 'tools/isswf-misses-core.mjs')).href
);
const { cliResult, ghRuns } = await import(pathToFileURL(join(source, 'tools/isswf-misses.mjs')).href);

const execWith = (cwd, env, ...args) => {
  const result = spawnSync(
    'git',
    [
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.autocrlf=false',
      ...args,
    ],
    {
      cwd,
      env: { ...process.env, ...env },
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const exec = (cwd, ...args) => execWith(cwd, {}, ...args);
const at = (date) => ({ GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
const times = (author, committer) => ({ GIT_AUTHOR_DATE: author, GIT_COMMITTER_DATE: committer });
const runner = (repo) => (argv) => {
  const result = spawnSync('git', ['-c', 'core.autocrlf=false', '-C', repo, ...argv], {
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
};
const review = (base, candidate) =>
  `# review\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n`;
// Earlier than every run fixture below, so a recorded review predates the runs unless a case says otherwise.
const REVIEW_TIME = '2026-12-01T00:00:00Z';

const cases = [];
const test = (name, body) => cases.push({ name, body });

const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-misses-')));
try {
  const repo = join(temp, 'repo');
  await mkdir(repo);
  initRepository(repo, ['-b', 'main']);
  const commitAt = async (files, message, env) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(repo, path, '..'), { recursive: true });
      await writeFile(join(repo, path), content);
    }
    execWith(repo, env, 'add', '-A');
    execWith(repo, env, 'commit', '-qm', message);
    return exec(repo, 'rev-parse', 'HEAD');
  };
  const commit = (files, message, date) => commitAt(files, message, date === undefined ? {} : at(date));
  const start = await commit({ 'README.md': 'start\n' }, 'start');
  exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
  const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  const reviewed = await commit(
    { '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature) },
    'records: V001',
    REVIEW_TIME,
  );
  const runsFile = join(temp, 'runs.json');
  const failure = [
    {
      databaseId: 1,
      headSha: feature,
      conclusion: 'failure',
      url: 'https://example.invalid/run/1',
      createdAt: '2026-12-06T10:00:00Z',
    },
  ];
  const success = [
    {
      databaseId: 2,
      headSha: feature,
      conclusion: 'success',
      url: 'https://example.invalid/run/2',
      createdAt: '2026-12-06T10:00:00Z',
    },
  ];
  const detect = (extra = {}) => detectMisses({ git: runner(repo), initiative: 'I0001', runs: [], ...extra });
  const ciOnly = (out) =>
    out.misses
      .filter((miss) => miss.kind === 'ci-only')
      .map((miss) => [miss.job, miss.review, miss.candidate, miss.evidence]);
  const reset = () => exec(repo, 'reset', '--hard', reviewed);

  const acceptanceRepo = join(temp, 'acceptance');
  await mkdir(acceptanceRepo);
  initRepository(acceptanceRepo, ['-b', 'main']);
  const acceptanceCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(acceptanceRepo, path, '..'), { recursive: true });
      await writeFile(join(acceptanceRepo, path), content);
    }
    exec(acceptanceRepo, 'add', '-A');
    exec(acceptanceRepo, 'commit', '-qm', message);
    return exec(acceptanceRepo, 'rev-parse', 'HEAD');
  };
  const plan = (initiative, statuses) =>
    `# ${initiative}: Fixture\n\nType: enhancement\n\n${statuses.map(([job, status]) => `## ${job}\n\n- Status: ${status}\n- Objective: Observe ${job}.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${job}/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable result\n\n### Evidence\n\n- ${status === 'completed' ? 'reviewed' : 'None.'}\n`).join('\n')}`;
  const miss = (kind) => `- Kind: ${kind}\n- Observer and evidence: fixture ${kind}\n`;
  const acceptanceStart = await acceptanceCommit({ 'README.md': 'start\n' }, 'start');
  exec(acceptanceRepo, 'update-ref', 'refs/remotes/origin/main', acceptanceStart);
  const acceptanceFeature = await acceptanceCommit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  await acceptanceCommit(
    { '.factory/initiatives/I0001/jobs/J001/V001.md': review(acceptanceStart, acceptanceFeature) },
    'records: V001',
  );
  exec(acceptanceRepo, 'revert', '--no-edit', acceptanceFeature);
  const acceptanceHead = await acceptanceCommit(
    {
      '.factory/initiatives/I0001/plan.md': plan('I0001', [
        ['J001', 'completed'],
        ['J002', 'completed'],
      ]),
      '.factory/initiatives/I0001/jobs/J001/A001.md': miss('ci-only'),
      '.factory/initiatives/I0001/jobs/J002/A001.md': miss('ci-only'),
      '.factory/initiatives/I0002/plan.md': plan('I0002', [['J001', 'completed']]),
    },
    'records: plans and attempts',
  );
  const acceptanceFile = join(acceptanceRepo, '.factory/delegated-acceptance.json');
  const acceptance = (...extra) => cliResult(['acceptance', '--project', acceptanceRepo, ...extra]);

  // A failed run at the reviewed candidate is a miss with the retrospective block.
  test('ci-only failed run at the candidate', async () => {
    const out = await detect({ runs: failure });
    assert.deepEqual(ciOnly(out), [['J001', 'V001', feature, 'https://example.invalid/run/1']]);
    assert.match(out.misses[0].block, /- Kind: ci-only/u);
    assert.match(out.misses[0].block, /Observer and evidence: tool-detected \(isswf-misses\)/u);
  });

  // A passing run on the same candidate is not a miss.
  test('ci-only passing run is not a miss', async () => {
    assert.deepEqual(ciOnly(await detect({ runs: success })), []);
  });

  // A failed run that started before the passing review entered Git is not a miss.
  test('ci-only run before the review commit is not a miss', async () => {
    const before = [
      {
        databaseId: 8,
        headSha: feature,
        conclusion: 'failure',
        url: 'https://example.invalid/run/8',
        createdAt: '2026-11-30T10:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: before })), []);
  });

  // A run without a parseable start keeps the reported behavior.
  test('ci-only run without createdAt is still reported', async () => {
    const undated = [{ databaseId: 9, headSha: feature, conclusion: 'failure', url: 'https://example.invalid/run/9' }];
    assert.deepEqual(ciOnly(await detect({ runs: undated })), [
      ['J001', 'V001', feature, 'https://example.invalid/run/9'],
    ]);
  });

  // A later edit, delete or re-addition does not move the commit that first added the review, even with a non-UTC offset and distinct author and committer times.
  test('ci-only uses the first add when the review is edited, deleted and re-added', async () => {
    reset();
    const reviewPath = '.factory/initiatives/I0001/jobs/J001/V001.md';
    await commitAt(
      { [reviewPath]: `${review(start, feature)}\n## Notes\n\nEdited after the first run.\n` },
      'records: V001 edit',
      times('2026-12-10T09:00:00+02:00', '2026-12-10T10:00:00+02:00'),
    );
    await rm(join(repo, reviewPath));
    await commitAt({}, 'records: V001 deleted', times('2026-12-11T09:00:00-05:00', '2026-12-11T10:00:00-05:00'));
    await commitAt(
      { [reviewPath]: review(start, feature) },
      'records: V001 re-added',
      times('2026-12-12T09:00:00+02:00', '2026-12-12T10:00:00+02:00'),
    );
    const between = [
      {
        databaseId: 12,
        headSha: feature,
        conclusion: 'failure',
        url: 'https://example.invalid/run/12',
        createdAt: '2026-12-06T10:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: between })), [
      ['J001', 'V001', feature, 'https://example.invalid/run/12'],
    ]);
    const after = [
      {
        databaseId: 13,
        headSha: feature,
        conclusion: 'failure',
        url: 'https://example.invalid/run/13',
        createdAt: '2026-12-13T10:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: after })), [
      ['J001', 'V001', feature, 'https://example.invalid/run/13'],
    ]);
    reset();
  });

  // The first add is compared as an instant at its committer time: author 07:00Z and committer 15:00Z (+05:00) put one run
  // between them (not a miss; `%aI` would report it) and one after 15:00Z (a miss; a raw string comparison would skip it).
  test('ci-only compares the first add by committer instant across offsets', async () => {
    exec(repo, 'reset', '--hard', feature);
    await commitAt(
      { '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature) },
      'records: V001 offset',
      times('2026-12-01T12:00:00+05:00', '2026-12-01T20:00:00+05:00'),
    );
    const between = [
      {
        databaseId: 14,
        headSha: feature,
        conclusion: 'failure',
        url: 'https://example.invalid/run/14',
        createdAt: '2026-12-01T10:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: between })), []);
    const after = [
      {
        databaseId: 15,
        headSha: feature,
        conclusion: 'failure',
        url: 'https://example.invalid/run/15',
        createdAt: '2026-12-01T16:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: after })), [
      ['J001', 'V001', feature, 'https://example.invalid/run/15'],
    ]);
    reset();
  });

  // --write appends the block once and a second run leaves the file unchanged.
  test('--write is idempotent', async () => {
    reset();
    await writeFile(runsFile, JSON.stringify(failure));
    assert.equal(
      (await cliResult(['detect', '--project', repo, '--initiative', 'I0001', '--runs', runsFile, '--write'])).exitCode,
      0,
    );
    const path = join(repo, '.factory/initiatives/I0001/misses.md');
    const first = await readFile(path, 'utf8');
    assert.match(first, /^# /mu);
    assert.equal(
      (await cliResult(['detect', '--project', repo, '--initiative', 'I0001', '--runs', runsFile, '--write'])).exitCode,
      0,
    );
    assert.equal(await readFile(path, 'utf8'), first);
    assert.equal(first.split('- Kind: ci-only').length - 1, 1);
  });

  // The CLI entry point prints the detection JSON and exits 0 for a miss and 1 when a kind is unchecked.
  test('CLI prints JSON and sets the exit code', async () => {
    reset();
    await writeFile(runsFile, JSON.stringify(failure));
    const invoke = () =>
      spawnSync(process.execPath, [cli, 'detect', '--project', repo, '--initiative', 'I0001', '--runs', runsFile], {
        encoding: 'utf8',
        timeout: 30000,
        windowsHide: true,
      });
    const ok = invoke();
    const okOut = JSON.parse(ok.stdout);
    assert.deepEqual(
      [ok.status, okOut.ok, okOut.initiative, okOut.misses.map((miss) => miss.kind)],
      [0, true, 'I0001', ['ci-only']],
    );
    exec(repo, 'update-ref', 'refs/remotes/origin/main', reviewed);
    const notOk = invoke();
    const notOkOut = JSON.parse(notOk.stdout);
    assert.deepEqual(
      [notOk.status, notOkOut.ok, notOkOut.unchecked.map((entry) => [entry.kind, entry.reason])],
      [1, false, [['uncovered-commit', 'empty-range']]],
    );
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
  });

  // A job and a kind list narrow detection: only that job's passing reviews are matched and the other kinds are not computed.
  test('job and kinds narrow detection', async () => {
    reset();
    await commit(
      { '.factory/initiatives/I0001/jobs/J002/V001.md': review(start, feature) },
      'records: J002 V001',
      REVIEW_TIME,
    );
    exec(repo, 'revert', '--no-edit', feature);
    const out = await detect({ runs: failure, job: 'J002', kinds: ['ci-only'] });
    assert.deepEqual(ciOnly(out), [['J002', 'V001', feature, 'https://example.invalid/run/1']]);
    assert.deepEqual([out.ok, out.misses.map((miss) => miss.kind), out.unchecked], [true, ['ci-only'], []]);
    reset();
  });

  // A runs lookup that cannot answer lists ci-only under unchecked, never as no miss.
  test('ci-only unchecked when runs are unavailable', async () => {
    const out = await detect({ runs: () => undefined });
    assert.deepEqual(
      [out.ok, out.unchecked.map((entry) => [entry.kind, entry.reason])],
      [false, [['ci-only', 'runs-unavailable']]],
    );
    assert.deepEqual(ciOnly(out), []);
  });

  // A revert of a commit inside the reviewed range is a miss.
  test('revert inside the reviewed range', async () => {
    reset();
    exec(repo, 'revert', '--no-edit', feature);
    const reverted = exec(repo, 'rev-parse', 'HEAD');
    assert.deepEqual(
      (await detect()).misses
        .filter((miss) => miss.kind === 'revert')
        .map((miss) => [miss.job, miss.review, miss.candidate, miss.evidence]),
      [['J001', 'V001', feature, reverted]],
    );
  });

  // A revert of a commit outside every reviewed range is not a miss.
  test('revert outside every reviewed range', async () => {
    reset();
    exec(repo, 'revert', '--no-edit', start);
    assert.deepEqual(
      (await detect()).misses.filter((miss) => miss.kind === 'revert'),
      [],
    );
  });

  // One uncovered commit across two reviewed jobs is one miss with no single job attribution.
  test('uncovered commit deduplicated across jobs', async () => {
    reset();
    const second = await commit(
      { '.factory/initiatives/I0001/jobs/J002/V001.md': review(start, feature) },
      'records: J002 V001',
    );
    const unreviewed = await commit({ 'src/y.mjs': 'export const y = 2;\n' }, 'unreviewed code');
    assert.deepEqual(
      (await detect()).misses
        .filter((miss) => miss.kind === 'uncovered-commit')
        .map((miss) => [miss.job, miss.evidence]),
      [[undefined, unreviewed]],
    );
    exec(repo, 'reset', '--hard', second);
    assert.deepEqual(
      (await detect()).misses.filter((miss) => miss.kind === 'uncovered-commit'),
      [],
    );
  });

  // A head after the candidate whose commits change only initiative records still chains to it.
  test('ci-only record-only head chains to the candidate', async () => {
    reset();
    const recordHead = await commit({ '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n' }, 'records: A001');
    const headFailure = [
      {
        databaseId: 3,
        headSha: recordHead,
        conclusion: 'failure',
        url: 'https://example.invalid/run/3',
        createdAt: '2026-12-06T10:00:00Z',
      },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: headFailure })), [
      ['J001', 'V001', feature, 'https://example.invalid/run/3'],
    ]);
  });

  // A failed run at a later code commit does not chain to the candidate, so it is not a ci-only miss.
  test('ci-only later code commit does not chain', async () => {
    reset();
    const codeHead = await commit({ 'src/z.mjs': 'export const z = 3;\n' }, 'later code');
    const headFailure = [
      { databaseId: 4, headSha: codeHead, conclusion: 'failure', url: 'https://example.invalid/run/4' },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: headFailure })), []);
  });

  // The CI lookup queries only chained heads: the candidate and the records-only commits after it, not later code or main commits.
  test('ci-only queries only chained heads', async () => {
    reset();
    exec(repo, 'checkout', '-q', '-b', 'p3-main', start);
    const mainAdvance = await commit({ 'src/main.mjs': 'export const m = 1;\n' }, 'main advance');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', mainAdvance);
    exec(repo, 'checkout', '-q', '-f', 'main');
    const recordHead = await commit({ '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n' }, 'records: A001');
    exec(repo, 'merge', '-q', '--no-edit', 'p3-main');
    await commit({ 'src/z.mjs': 'export const z = 3;\n' }, 'later code');
    const heads = [];
    await detect({
      runs: (head) => {
        heads.push(head);
        return [];
      },
    });
    assert.deepEqual(heads.sort(), [feature, recordHead, reviewed].sort());
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
  });

  // A commit on origin/main after the candidate is never a query head, so its failed run is not a miss.
  test('ci-only commit on origin/main after the candidate does not chain', async () => {
    reset();
    exec(repo, 'checkout', '-q', '-b', 'mainline');
    const mainAdvance = await commit({ 'src/main.mjs': 'export const m = 0;\n' }, 'main advance');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', mainAdvance);
    const headFailure = [
      { databaseId: 5, headSha: mainAdvance, conclusion: 'failure', url: 'https://example.invalid/run/5' },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: headFailure })), []);
    exec(repo, 'checkout', '-q', '-f', 'main');
  });

  // Uncovered-commit detection and its review chain follow the configured base branch, not origin/main.
  test('uncovered commits follow the configured base branch', async () => {
    reset();
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
    const startBranch = exec(repo, 'branch', '--show-current');
    exec(repo, 'checkout', '-q', '-b', 'cfg-develop', start);
    const developTip = await commit({ 'src/develop.mjs': 'export const d = 1;\n' }, 'develop code');
    exec(repo, 'update-ref', 'refs/remotes/origin/develop', developTip);
    exec(repo, 'checkout', '-q', '-b', 'cfg-job', reviewed);
    exec(repo, 'merge', '-q', '--no-edit', 'cfg-develop');
    exec(repo, 'config', 'isswf.baseBranch', 'develop');
    let out;
    try {
      out = await detect();
    } finally {
      exec(repo, 'config', '--unset', 'isswf.baseBranch');
      exec(repo, 'checkout', '-q', '-f', startBranch);
    }
    assert.deepEqual(
      out.unchecked.filter((entry) => entry.kind === 'uncovered-commit'),
      [],
    );
    assert.deepEqual(
      out.misses.filter((miss) => miss.kind === 'uncovered-commit'),
      [],
      'the develop commit is below the configured merge base and the merge adds no code',
    );
  });

  // A code commit on origin/main between the candidate and a records-only head is not a record-only chain.
  test('ci-only main code commit between candidate and records head does not chain', async () => {
    reset();
    exec(repo, 'update-ref', 'refs/remotes/origin/main', feature);
    exec(repo, 'checkout', '-q', '-b', 'p1-main', feature);
    const mainAdvance = await commit({ 'src/main.mjs': 'export const m = 1;\n' }, 'main advance');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', mainAdvance);
    exec(repo, 'checkout', '-q', '-b', 'p1-chain', mainAdvance);
    const recordHead = await commit(
      {
        '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature),
        '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n',
      },
      'records: V001 A001',
    );
    const headFailure = [
      { databaseId: 6, headSha: recordHead, conclusion: 'failure', url: 'https://example.invalid/run/6' },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: headFailure })), []);
    exec(repo, 'checkout', '-q', '-f', 'main');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
  });

  // A records-only head that is on origin/main is refused by the head-on-main guard.
  test('ci-only records-only head on origin/main does not chain', async () => {
    reset();
    const recordHead = await commit(
      {
        '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature),
        '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n',
      },
      'records on main',
    );
    exec(repo, 'update-ref', 'refs/remotes/origin/main', recordHead);
    const headFailure = [
      { databaseId: 7, headSha: recordHead, conclusion: 'failure', url: 'https://example.invalid/run/7' },
    ];
    assert.deepEqual(ciOnly(await detect({ runs: headFailure })), []);
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
  });

  // A review range Git cannot read is listed as unchecked instead of covering nothing.
  test('revert range-unreadable is unchecked', async () => {
    reset();
    const bogus = review(start, 'b'.repeat(40));
    await commit({ '.factory/initiatives/I0001/jobs/J002/V001.md': bogus }, 'records: J002 V001');
    const out = await detect();
    assert.deepEqual(
      out.unchecked.filter((entry) => entry.kind === 'revert').map((entry) => [entry.review, entry.reason]),
      [['V001', 'range-unreadable']],
    );
  });

  // A head level with origin/main has no coverage range and is listed as unchecked.
  test('uncovered empty range is unchecked', async () => {
    exec(repo, 'reset', '--hard', start);
    const out = await detect();
    assert.deepEqual(
      out.unchecked.filter((entry) => entry.kind === 'uncovered-commit').map((entry) => entry.reason),
      ['empty-range'],
    );
  });

  // The gh command runs in the project and asks only for the candidate's runs; a failure reads as unavailable.
  test('gh runs are bound to the project and the candidate', async () => {
    assert.equal(typeof ghRuns, 'function');
    const calls = [];
    const spawn = (command, args, options) => {
      calls.push({ command, args, options });
      return { status: 0, stdout: JSON.stringify(failure) };
    };
    assert.deepEqual(ghRuns(repo, feature, spawn), failure);
    assert.deepEqual(
      calls.map((call) => [call.command, call.args, call.options.cwd]),
      [['gh', ['run', 'list', '--commit', feature, '--json', 'databaseId,headSha,conclusion,url,createdAt'], repo]],
    );
    assert.equal(
      ghRuns(repo, feature, () => ({ status: 1, stdout: '' })),
      undefined,
    );
  });

  // A review entry date query that fails does not abort the other kinds, and a run it cannot date stays reported.
  test('unreadable review entry date keeps the other kinds and reports the run', async () => {
    reset();
    exec(repo, 'revert', '--no-edit', feature);
    const reverted = exec(repo, 'rev-parse', 'HEAD');
    const noEntryDate = (argv) =>
      argv[0] === 'log' && argv.includes('--diff-filter=A') ? { exitCode: 1, stdout: '' } : runner(repo)(argv);
    const out = await detectMisses({ git: noEntryDate, initiative: 'I0001', runs: failure });
    assert.deepEqual(ciOnly(out), [['J001', 'V001', feature, 'https://example.invalid/run/1']]);
    assert.deepEqual(
      out.misses
        .filter((miss) => miss.kind === 'revert')
        .map((miss) => [miss.job, miss.review, miss.candidate, miss.evidence]),
      [['J001', 'V001', feature, reverted]],
    );
    assert.deepEqual(out.unchecked, []);
    reset();
  });

  // The squash check reads passing reviews without their entry date, so a failing date query does not abort it.
  test('squash check does not read the review entry date', async () => {
    reset();
    const noEntryDate = (argv) =>
      argv[0] === 'log' && argv.includes('--diff-filter=A') ? { exitCode: 1, stdout: '' } : runner(repo)(argv);
    assert.deepEqual(await squashIntegratedJobs({ git: noEntryDate, initiative: 'I0001', jobs: ['J001'] }), []);
    reset();
  });

  // A git log that fails lists revert under unchecked instead of reporting no miss, with a passing review present.
  test('revert log-unavailable is unchecked', async () => {
    reset();
    const noLog = (argv) => (argv[0] === 'log' ? { exitCode: 1, stdout: '' } : runner(repo)(argv));
    const out = await detectMisses({ git: noLog, initiative: 'I0001', runs: [] });
    assert.deepEqual(
      out.unchecked.filter((entry) => entry.kind === 'revert').map((entry) => entry.reason),
      ['log-unavailable'],
    );
  });

  // A project without a state directory is refused instead of growing or guessing one.
  test('state-not-found is refused', async () => {
    const empty = join(temp, 'empty');
    await mkdir(empty);
    await writeFile(runsFile, JSON.stringify([]));
    const result = await cliResult(['detect', '--project', empty, '--initiative', 'I0001', '--runs', runsFile]);
    assert.deepEqual([result.exitCode, result.out.code], [1, 'state-not-found']);
  });

  // Without a criterion file, acceptance uses the defaults, counts the window's recorded and detected misses, and writes nothing.
  test('acceptance reports defaults over the window', async () => {
    await rm(acceptanceFile, { force: true });
    const before = exec(acceptanceRepo, 'status', '--porcelain');
    const result = await acceptance();
    assert.equal(result.exitCode, 0);
    assert.deepEqual(result.out, {
      ok: true,
      holds: false,
      window: 10,
      jobs: [
        { initiative: 'I0001', job: 'J001' },
        { initiative: 'I0001', job: 'J002' },
        { initiative: 'I0002', job: 'J001' },
      ],
      misses: { 'ci-only': 2, revert: 1, 'uncovered-commit': 1 },
      measuredKinds: ['ci-only', 'revert', 'uncovered-commit'],
      unmeasuredKinds: [],
      squashIntegrated: [],
      rollbackExercised: null,
      reasons: ['window-incomplete', 'misses-above-max', 'rollback-not-exercised'],
    });
    assert.equal(await readFile(acceptanceFile, 'utf8').catch(() => null), null);
    assert.equal(exec(acceptanceRepo, 'status', '--porcelain'), before);
  });

  // init creates the default record once; a later init leaves an existing criterion unchanged.
  test('acceptance init writes defaults only when absent', async () => {
    await rm(acceptanceFile, { force: true });
    assert.equal((await acceptance('--init')).exitCode, 0);
    assert.deepEqual(JSON.parse(await readFile(acceptanceFile, 'utf8')), {
      window: 10,
      maxMisses: 0,
      rollbackExercised: null,
    });
    const configured = '{"window":2,"maxMisses":3,"rollbackExercised":"operator exercised rollback"}\n';
    await writeFile(acceptanceFile, configured);
    assert.equal((await acceptance('--init')).exitCode, 0);
    assert.equal(await readFile(acceptanceFile, 'utf8'), configured);
  });

  // A configured window and threshold hold when every required kind was measured and a rollback is recorded.
  test('acceptance holds under the configured criterion', async () => {
    const result = await acceptance();
    assert.deepEqual(
      [result.exitCode, result.out.ok, result.out.holds, result.out.window, result.out.reasons],
      [0, true, true, 2, []],
    );
    assert.deepEqual(result.out.jobs, [
      { initiative: 'I0001', job: 'J002' },
      { initiative: 'I0002', job: 'J001' },
    ]);
    assert.deepEqual(result.out.misses, { 'ci-only': 1, revert: 0, 'uncovered-commit': 0 });
  });

  // A window initiative entirely below origin/main is still scanned; the non-record commit after main does not hide its uncovered commits.
  test('uncovered commit is measured for an initiative below origin/main', async () => {
    await writeFile(acceptanceFile, '{"window":3,"maxMisses":0,"rollbackExercised":"operator exercised rollback"}\n');
    exec(acceptanceRepo, 'update-ref', 'refs/remotes/origin/main', acceptanceHead);
    await acceptanceCommit({ 'src/after-main.mjs': 'export const after = 1;\n' }, 'after main');
    const result = await acceptance();
    exec(acceptanceRepo, 'reset', '--hard', acceptanceHead);
    exec(acceptanceRepo, 'update-ref', 'refs/remotes/origin/main', acceptanceStart);
    assert.deepEqual(result.out.jobs, [
      { initiative: 'I0001', job: 'J001' },
      { initiative: 'I0001', job: 'J002' },
      { initiative: 'I0002', job: 'J001' },
    ]);
    assert.ok(result.out.measuredKinds.includes('uncovered-commit'));
    assert.ok((result.out.misses['uncovered-commit'] ?? 0) >= 1);
  });

  // A commit the coverage check cannot attribute to one reviewed job leaves uncovered-commit unmeasured instead of measured on partial data.
  test('acceptance leaves unattributed uncovered commits unmeasured', async () => {
    const repo = join(temp, 'ambiguous');
    await mkdir(repo);
    initRepository(repo, ['-b', 'main']);
    const commit = async (files, message) => {
      for (const [path, content] of Object.entries(files)) {
        await mkdir(join(repo, path, '..'), { recursive: true });
        await writeFile(join(repo, path), content);
      }
      exec(repo, 'add', '-A');
      exec(repo, 'commit', '-qm', message);
      return exec(repo, 'rev-parse', 'HEAD');
    };
    const start = await commit({ 'README.md': 'start\n' }, 'start');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
    const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
    await commit(
      {
        '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature),
        '.factory/initiatives/I0001/jobs/J002/V001.md': review(start, feature),
      },
      'records: J001 and J002 V001',
    );
    await commit({ 'src/y.mjs': 'export const y = 1;\n' }, 'unreviewed');
    await commit(
      {
        '.factory/initiatives/I0001/plan.md': plan('I0001', [
          ['J001', 'completed'],
          ['J002', 'completed'],
        ]),
      },
      'records: plan',
    );
    await writeFile(
      join(repo, '.factory/delegated-acceptance.json'),
      '{"window":2,"maxMisses":10,"rollbackExercised":"operator exercised rollback"}\n',
    );
    const result = await cliResult(['acceptance', '--project', repo]);
    assert.deepEqual(
      [
        result.exitCode,
        result.out.ok,
        result.out.holds,
        result.out.measuredKinds,
        result.out.unmeasuredKinds,
        result.out.reasons,
      ],
      [1, false, false, ['ci-only', 'revert'], ['uncovered-commit'], ['uncovered-commit-unattributed']],
    );
    assert.deepEqual(result.out.misses, { 'ci-only': 0, revert: 0 });
  });

  // A job integrated by squash has no commits on the line, so revert and uncovered-commit are unmeasured and the job is named.
  test('acceptance leaves squash-integrated jobs unmeasured', async () => {
    const repo = join(temp, 'squash');
    await mkdir(repo);
    initRepository(repo, ['-b', 'main']);
    const commit = async (files, message) => {
      for (const [path, content] of Object.entries(files)) {
        await mkdir(join(repo, path, '..'), { recursive: true });
        await writeFile(join(repo, path), content);
      }
      exec(repo, 'add', '-A');
      exec(repo, 'commit', '-qm', message);
      return exec(repo, 'rev-parse', 'HEAD');
    };
    const start = await commit({ 'README.md': 'start\n' }, 'start');
    exec(repo, 'update-ref', 'refs/remotes/origin/main', start);
    exec(repo, 'checkout', '-q', '-b', 'feature');
    const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
    await commit({ '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature) }, 'records: V001');
    exec(repo, 'checkout', '-q', '-b', 'squashed', start);
    await commit(
      {
        'src/x.mjs': 'export const x = 1;\n',
        '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature),
        '.factory/initiatives/I0001/plan.md': plan('I0001', [['J001', 'completed']]),
      },
      'squash merge',
    );
    await writeFile(
      join(repo, '.factory/delegated-acceptance.json'),
      '{"window":1,"maxMisses":10,"rollbackExercised":"operator exercised rollback"}\n',
    );
    const result = await cliResult(['acceptance', '--project', repo]);
    assert.deepEqual(
      [
        result.exitCode,
        result.out.ok,
        result.out.holds,
        result.out.measuredKinds,
        result.out.unmeasuredKinds,
        result.out.reasons,
        result.out.squashIntegrated,
      ],
      [1, false, false, ['ci-only'], ['revert', 'uncovered-commit'], ['squash-integrated'], ['I0001/J001']],
    );
  });

  // An initiative-level block counts only when it names a window job, or no job at all.
  test('acceptance counts only window job initiative blocks', async () => {
    const initiative = join(acceptanceRepo, '.factory/initiatives/I0001');
    const block = (kind, job) => `- Kind: ${kind}\n- Observer and evidence: fixture ${kind}${job ? ` ${job}` : ''}\n`;
    await writeFile(
      join(initiative, 'misses.md'),
      `# Misses\n\n${block('revert', 'J002')}\n${block('revert', 'J001')}\n${block('ci-only')}`,
    );
    await writeFile(join(initiative, 'ci-misses.md'), `# Misses\n\n${block('ci-only', 'J001')}`);
    await writeFile(acceptanceFile, '{"window":2,"maxMisses":10,"rollbackExercised":"operator exercised rollback"}\n');
    const result = await acceptance();
    await rm(join(initiative, 'misses.md'), { force: true });
    await rm(join(initiative, 'ci-misses.md'), { force: true });
    assert.deepEqual(result.out.misses, { 'ci-only': 2, revert: 1, 'uncovered-commit': 0 });
  });

  // The report counts only automatic miss kinds; manual kinds a record names are ignored.
  test('acceptance ignores manual miss kinds', async () => {
    const initiative = join(acceptanceRepo, '.factory/initiatives/I0001');
    const block = (kind) => `- Kind: ${kind}\n- Observer and evidence: fixture ${kind}\n`;
    await writeFile(
      join(initiative, 'misses.md'),
      `# Misses\n\n${block('later-contradicted')}\n${block('bug-issue')}\n${block('false-pass')}`,
    );
    await writeFile(acceptanceFile, '{"window":2,"maxMisses":10,"rollbackExercised":"operator exercised rollback"}\n');
    const result = await acceptance();
    await rm(join(initiative, 'misses.md'), { force: true });
    assert.deepEqual(result.out.misses, { 'ci-only': 1, revert: 0, 'uncovered-commit': 0 });
    assert.deepEqual(result.out.measuredKinds, ['ci-only', 'revert', 'uncovered-commit']);
    assert.deepEqual(result.out.reasons, []);
  });

  // Fewer completed jobs than the configured window cannot hold even when the threshold and rollback pass.
  test('acceptance names an incomplete window', async () => {
    await writeFile(
      acceptanceFile,
      '{"window":10,"maxMisses":100,"rollbackExercised":"operator exercised rollback"}\n',
    );
    const result = await acceptance();
    assert.deepEqual(
      [result.exitCode, result.out.ok, result.out.holds, result.out.reasons],
      [0, true, false, ['window-incomplete']],
    );
  });

  // A window job whose initiative has no history to scan leaves uncovered-commit unmeasured instead of reporting it covered.
  test('acceptance names an unmeasured required kind', async () => {
    const untracked = join(acceptanceRepo, '.factory/initiatives/I0003');
    await mkdir(untracked, { recursive: true });
    await writeFile(join(untracked, 'plan.md'), plan('I0003', [['J001', 'completed']]));
    await writeFile(acceptanceFile, '{"window":1,"maxMisses":0,"rollbackExercised":"operator exercised rollback"}\n');
    const result = await acceptance();
    await rm(untracked, { recursive: true, force: true });
    assert.deepEqual(
      [
        result.exitCode,
        result.out.ok,
        result.out.holds,
        result.out.measuredKinds,
        result.out.unmeasuredKinds,
        result.out.reasons,
      ],
      [1, false, false, ['ci-only', 'revert'], ['uncovered-commit'], ['uncovered-commit-unmeasured']],
    );
    assert.deepEqual(result.out.misses, { 'ci-only': 0, revert: 0 });
  });

  const days = (date, count) => new Date(Date.parse(date) + count * 86400000).toISOString();
  const kindMisses = (out, kind) => out.misses.filter((miss) => miss.kind === kind);

  // A fix-subject commit that changes a reviewed path inside the window is a later-fix miss; each non-miss case breaks one condition.
  test('later-fix proposes a fix of a reviewed path inside the window', async () => {
    reset();
    const candidateDate = exec(repo, 'show', '-s', '--format=%cI', feature);
    const fix = await commit(
      { 'src/x.mjs': 'export const x = 2;\n' },
      'fix(x): correct the value',
      days(candidateDate, 3),
    );
    const found = kindMisses(await detect({ kinds: ['later-fix'] }), 'later-fix');
    assert.deepEqual(
      found.map((miss) => [miss.job, miss.review, miss.candidate, miss.evidence]),
      [['J001', 'V001', feature, fix]],
    );
    assert.match(found[0].block, /- Kind: later-fix/u);
    assert.match(found[0].block, /Observer and evidence: tool-detected \(isswf-misses\) .*src\/x\.mjs/u);
    assert.deepEqual(kindMisses(await detect({ kinds: ['later-fix'], windowDays: 2 }), 'later-fix'), []);
    reset();
  });

  test('later-fix ignores a non-fix subject, other paths, a late fix and record-only changes', async () => {
    reset();
    const candidateDate = exec(repo, 'show', '-s', '--format=%cI', feature);
    await commit({ 'src/x.mjs': 'export const x = 3;\n' }, 'feat(x): add behavior', days(candidateDate, 2));
    await commit({ 'src/other.mjs': 'export const o = 1;\n' }, 'fix: unrelated path', days(candidateDate, 2));
    await commit({ 'src/x.mjs': 'export const x = 4;\n' }, 'fix: too late', days(candidateDate, 30));
    await commit(
      { '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n' },
      'fix: record typo',
      days(candidateDate, 2),
    );
    assert.deepEqual(kindMisses(await detect({ kinds: ['later-fix'] }), 'later-fix'), []);
    assert.equal(kindMisses(await detect({ kinds: ['later-fix'], windowDays: 40 }), 'later-fix').length, 1);
    reset();
  });

  // A fix-subject commit inside another passing review's range is that job's reviewed work, not a miss of the first job.
  test('later-fix ignores a commit reviewed under another job', async () => {
    reset();
    const candidateDate = exec(repo, 'show', '-s', '--format=%cI', feature);
    const second = await commit(
      { 'src/x.mjs': 'export const x = 5;\n' },
      'fix(x): second job own change',
      days(candidateDate, 2),
    );
    await commit(
      { '.factory/initiatives/I0001/jobs/J002/V001.md': review(feature, second) },
      'records: J002 V001',
      REVIEW_TIME,
    );
    assert.deepEqual(kindMisses(await detect({ kinds: ['later-fix'] }), 'later-fix'), []);
    reset();
  });

  // A decision that says an operator correction and names an integrated job is a miss for that job; a plain decision or a job with no passing review is not.
  test('operator-correction proposes a Decisions entry against an integrated job', async () => {
    reset();
    const planText =
      '# I0001: Fixture\n\n## Decisions\n\n' +
      '- 2026-12-02: Operator correction: J001 left the export unchecked.\n' +
      '- 2026-12-03: Operator corrección: J002 no tenía revisión.\n' +
      '- 2026-12-04: Operator chose to start J001 first.\n\n## J001\n\n- Status: completed\n- Objective: Operator correction text outside Decisions J001.\n';
    await commit({ '.factory/initiatives/I0001/plan.md': planText }, 'records: plan');
    const found = kindMisses(await detect({ kinds: ['operator-correction'] }), 'operator-correction');
    assert.deepEqual(
      found.map((miss) => [miss.job, miss.review, miss.candidate]),
      [['J001', 'V001', feature]],
    );
    assert.match(found[0].observer, /plan\.md/u);
    assert.match(found[0].evidence, /2026-12-02/u);
    assert.deepEqual(kindMisses(await detect({ kinds: ['ci-only', 'revert'] }), 'operator-correction'), []);
    reset();
  });

  test('operator-correction reads a plan in the legacy state directory', async () => {
    reset();
    exec(repo, 'reset', '--hard', feature);
    await commit(
      {
        '.isswf/initiatives/I0001/jobs/J001/V001.md': review(start, feature),
        '.isswf/initiatives/I0001/plan.md': '## Decisions\n\n- 2026-12-02: Operator correction on J001.\n',
      },
      'records: legacy',
    );
    assert.equal(kindMisses(await detect({ kinds: ['operator-correction'] }), 'operator-correction').length, 1);
    reset();
  });

  test('CLI --window-days sets the later-fix window and refuses a bad value', async () => {
    reset();
    const candidateDate = exec(repo, 'show', '-s', '--format=%cI', feature);
    await commit({ 'src/x.mjs': 'export const x = 5;\n' }, 'fix: x', days(candidateDate, 20));
    const kinds = async (extra) =>
      (
        await cliResult(['detect', '--project', repo, '--initiative', 'I0001', '--runs', runsFile, ...extra])
      ).out.misses?.map((entry) => entry.kind) ?? [];
    await writeFile(runsFile, '[]');
    assert.ok(!(await kinds([])).includes('later-fix'));
    assert.ok((await kinds(['--window-days', '30'])).includes('later-fix'));
    for (const bad of ['0', '-1', 'x', '1.5'])
      assert.equal(
        (await cliResult(['detect', '--project', repo, '--initiative', 'I0001', '--window-days', bad])).out.code,
        'usage',
      );
    assert.equal((await cliResult(['ledger', '--project', repo, '--window-days', '3'])).out.code, 'usage');
    reset();
  });

  // The ledger counts each new kind from the blocks the coordinator records.
  test('ledger counts later-fix and operator-correction blocks', async () => {
    const ledgerRoot = join(temp, 'ledger-kinds');
    await mkdir(join(ledgerRoot, '.factory/initiatives/I0001'), { recursive: true });
    await writeFile(
      join(ledgerRoot, '.factory/initiatives/I0001/misses.md'),
      `# Misses\n\n${miss('later-fix')}\n${miss('operator-correction')}\n${miss('operator-correction')}`,
    );
    const { out } = await cliResult(['ledger', '--project', ledgerRoot]);
    assert.deepEqual(
      out.ledger.map((entry) => [entry.kind, entry.count]),
      [
        ['later-fix', 1],
        ['operator-correction', 2],
      ],
    );
  });

  const failures = [];
  for (const { name, body } of cases) {
    try {
      await body();
    } catch (error) {
      failures.push({ name, error });
      console.error(`FAIL ${name}: ${error.code ? `${error.code} ` : ''}${error.message.split('\n')[0]}`);
    }
  }
  if (failures.length) {
    console.error(`${failures.length} of ${cases.length} cases failed`);
    process.exitCode = 1;
  } else console.log('PASS misses');
} finally {
  await rm(temp, { recursive: true, force: true });
}
