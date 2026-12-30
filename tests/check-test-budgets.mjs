import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const tool = join(source, 'tools/check-test-budgets.mjs');
const budgetFile = 'tooling/quality/test-budgets.json';

// The manifest rule: the job tier selects the budget check for a changed test, tool or budgets file, never for a documentation change.
const { checks } = JSON.parse(readFileSync(join(source, '.factory/verification.json'), 'utf8'));
const row = checks.find((check) => check.argv.includes('tools/check-test-budgets.mjs'));
assert.ok(row, 'the verification manifest runs the budget check');
assert.equal(row.id, 'test-budgets');
assert.equal(row.cost, 'job');
assert.equal(row.exclusive, true, 'the timing-sensitive budget check runs alone');
assert.ok(row.covers.includes('tests/'), `covers every test: ${row.covers}`);
assert.ok(row.covers.includes(budgetFile), `covers the budgets file: ${row.covers}`);
assert.ok(row.covers.includes('tools/'), `covers every tool, whose change can move the count of a test: ${row.covers}`);
assert.ok(!row.covers.some((cover) => cover.startsWith('docs/')), `a docs-only change is not covered: ${row.covers}`);

const temp = mkdtempSync(join(tmpdir(), 'isswf-check-test-budgets-'));
const repo = join(temp, 'repo');
const git = (...args) => execFileSync('git', gitFixtureArgs(args), { cwd: repo, encoding: 'utf8' }).trim();
const write = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const commit = (message) => {
  git('add', '-A');
  git('commit', '-qm', message);
  return git('rev-parse', 'HEAD');
};
// The tool starts its own counted scripts, so it runs without a counting preload inherited from tools/check-quality.mjs.
const withoutCounter = () =>
  (process.env.NODE_OPTIONS ?? '')
    .split(/\s+/u)
    .filter((token) => !token.includes('spawn-counter.mjs'))
    .join(' ');
const run = (...options) => {
  const result = spawnSync(process.execPath, [tool, repo, ...options], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, NODE_OPTIONS: withoutCounter() },
  });
  assert.equal(result.error, undefined);
  return { status: result.status, out: JSON.parse(result.stdout), stderr: result.stderr };
};
const budgets = (map) => JSON.stringify(map, null, 2);
// The fixture copy of tools/check-quality.mjs only needs its test table for the budget tool to read.
const testTable = (paths) => `const testTable = [\n${paths.map((path) => `  ['result', '${path}'],`).join('\n')}\n];\n`;

// A script that starts more processes than its budget allows; the fixture copies the real counting preload so the count is the tool's own.
const spawning = `import { spawnSync } from 'node:child_process';
for (let index = 0; index < 6; index += 1) spawnSync(process.execPath, ['-e', '0']);
`;
const quiet = "console.log('quiet: PASS');\n";

try {
  mkdirSync(repo);
  initRepository(repo, ['-b', 'main']);
  git('config', 'user.email', 't@example.invalid');
  git('config', 'user.name', 'T');
  cpSync(join(source, 'tooling/quality/spawn-counter.mjs'), join(repo, 'tooling/quality/spawn-counter.mjs'), {
    recursive: false,
  });
  write(budgetFile, budgets({ 'tests/spawner.mjs': 0 }));
  write('tests/spawner.mjs', quiet);
  write('tests/ci-only.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs']));
  commit('base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  // A changed test is measured and its overrun fails with the count and the budget file it must be raised in.
  write('tests/spawner.mjs', spawning);
  commit('overrun');
  const overrun = run();
  assert.equal(overrun.status, 1, overrun.stderr);
  assert.deepEqual(overrun.out.measured, ['tests/spawner.mjs']);
  assert.equal(overrun.out.scripts['tests/spawner.mjs'].budget, 0);
  assert.equal(overrun.out.scripts['tests/spawner.mjs'].spawns, 6);
  assert.ok(
    overrun.out.failures.some((failure) => failure.includes('tests/spawner.mjs') && failure.includes(budgetFile)),
    JSON.stringify(overrun.out.failures),
  );
  // Each failure is also a line of stderr that starts with FAILED, the form the tier report looks for.
  for (const failure of overrun.out.failures)
    assert.ok(overrun.stderr.split(/\r?\n/u).includes(`FAILED budget ${failure}`), overrun.stderr);

  // A docs-only change measures nothing, so the job tier spends no budget check on it.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('docs/en/guide.md', '# Guide\n');
  commit('docs only');
  const docsOnly = run();
  assert.equal(docsOnly.status, 0, docsOnly.stderr);
  assert.deepEqual(docsOnly.out.measured, []);
  assert.deepEqual(docsOnly.out.scripts, {});

  // A new or different budget entry is measured, whether or not its script changed.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/quiet.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs']));
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10 }));
  commit('budgets');
  const all = run();
  assert.equal(all.status, 0, JSON.stringify(all.out.failures));
  assert.deepEqual(all.out.measured, ['tests/quiet.mjs', 'tests/spawner.mjs']);
  assert.deepEqual(Object.keys(all.out.scripts).sort(), ['tests/quiet.mjs', 'tests/spawner.mjs']);
  assert.deepEqual(all.out.failures, []);

  // `--all` measures every budgeted script although nothing changed since the merge base.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.deepEqual(run('--all').out.measured, ['tests/quiet.mjs', 'tests/spawner.mjs']);

  // Only the scripts whose entry is new or different are measured, for either platform; a removed entry measures nothing by itself.
  const measuredAfter = (label, change) => {
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    change();
    commit(label);
    const result = run();
    assert.equal(result.status, 0, `${label}: ${JSON.stringify(result.out.failures)}`);
    return result.out.measured;
  };
  const afterBudgets = (label, text) => measuredAfter(label, () => write(budgetFile, text));
  const both = ['tests/quiet.mjs', 'tests/spawner.mjs'];
  assert.deepEqual(afterBudgets('one entry', budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 11 })), [
    'tests/spawner.mjs',
  ]);
  assert.deepEqual(afterBudgets('removed entry', budgets({ 'tests/spawner.mjs': 11 })), []);
  const perPlatform = (win32) => budgets({ 'tests/quiet.mjs': { win32, linux: 5 }, 'tests/spawner.mjs': 11 });
  assert.deepEqual(afterBudgets('new entry', perPlatform(5)), ['tests/quiet.mjs']);
  assert.deepEqual(afterBudgets('one platform', perPlatform(6)), ['tests/quiet.mjs']);
  assert.deepEqual(
    measuredAfter('changed test and another entry', () => {
      write('tests/spawner.mjs', `${spawning}// changed\n`);
      write(budgetFile, perPlatform(7));
    }),
    both,
  );

  // Without a readable version of the file at the merge base, every budgeted script is measured.
  git('rm', '-q', budgetFile);
  commit('no budgets file');
  assert.deepEqual(afterBudgets('absent at base', perPlatform(5)), both);
  write(budgetFile, '{');
  commit('broken budgets file');
  assert.deepEqual(
    afterBudgets('unparseable at base', budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10 })),
    both,
  );

  // A changed test without a budget entry is measured and refused as "no entry", the same rule check-quality applies, instead of passing unmeasured.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/unbudgeted.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/unbudgeted.mjs']));
  commit('unbudgeted test');
  const missing = run();
  assert.equal(missing.status, 1, missing.stderr);
  assert.deepEqual(missing.out.measured, ['tests/unbudgeted.mjs']);
  assert.ok(
    missing.out.failures.some(
      (failure) =>
        failure.includes('tests/unbudgeted.mjs') && failure.includes('no entry') && failure.includes(budgetFile),
    ),
    JSON.stringify(missing.out.failures),
  );

  // A changed CI-only test that the quality run's table does not list passes unmeasured, so the job tier does not demand a budget entry for it.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/ci-only.mjs', `${quiet}// changed\n`);
  commit('ci-only test');
  const ciOnly = run();
  assert.equal(ciOnly.status, 0, ciOnly.stderr);
  assert.deepEqual(ciOnly.out.measured, []);
  assert.deepEqual(ciOnly.out.scripts, {});

  // A deleted test is still in the change list, but it no longer exists at HEAD, so it is not measured and its stale budget entry is ignored.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/removed.mjs', quiet);
  write(
    'tools/check-quality.mjs',
    testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/unbudgeted.mjs', 'tests/removed.mjs']),
  );
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10, 'tests/removed.mjs': 5 }));
  commit('removed test');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  rmSync(join(repo, 'tests/removed.mjs'));
  commit('delete removed test');
  const deleted = run();
  assert.equal(deleted.status, 0, deleted.stderr);
  assert.deepEqual(deleted.out.measured, []);
  assert.deepEqual(deleted.out.scripts, {});

  // The measured range follows the configured base branch, not origin/main.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/quiet.mjs', `${quiet}// configured base\n`);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs']));
  commit('configured base change');
  git('update-ref', 'refs/remotes/origin/develop', 'HEAD');
  git('config', 'isswf.baseBranch', 'develop');
  const configured = run();
  git('config', '--unset', 'isswf.baseBranch');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(configured.status, 0, configured.stderr);
  assert.deepEqual(configured.out.measured, [], 'a clean tree above the configured base measures nothing');

  // The counting preload, the budget rule, this tool and the test helpers move the counts of every script they load, so each of these changes re-measures every budgeted script.
  const touch = (path) =>
    write(path, `${existsSync(join(repo, path)) ? readFileSync(join(repo, path), 'utf8') : ''}// changed\n`);
  for (const shared of [
    'tooling/quality/spawn-counter.mjs',
    'tooling/quality/test-budgets.mjs',
    'tools/check-test-budgets.mjs',
    'tests/support/git-fixture.mjs',
  ]) {
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    touch(shared);
    commit(`shared ${shared}`);
    const sharedChange = run();
    assert.equal(sharedChange.status, 0, sharedChange.stderr);
    assert.deepEqual(sharedChange.out.measured, ['tests/quiet.mjs', 'tests/spawner.mjs'], shared);
  }

  // A script that fails is reported as a failure and not judged against its budget, because a partial run's spawn count says nothing about a complete one.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/failing.mjs', `${spawning}process.exit(1);\n`);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/failing.mjs']));
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10, 'tests/failing.mjs': 0 }));
  commit('failing test');
  const failing = run();
  assert.equal(failing.status, 1, failing.stderr);
  assert.deepEqual(
    failing.out.failures
      .filter((failure) => failure.includes('tests/failing.mjs'))
      .map((failure) => failure.split('\n')[0]),
    ['FAILED tests/failing.mjs'],
    JSON.stringify(failing.out.failures),
  );
  assert.ok(!Object.hasOwn(failing.out.scripts, 'tests/failing.mjs'), 'a failed script has no judged measurement');
  assert.match(failing.stderr, /^FAILED tests\/failing\.mjs\r?$/mu, 'a failed script is named on stderr too');
  // A script whose verification row already ran it, and passed, is judged by the row's counts and is not started again.
  const rows = join(temp, 'rows list');
  const logs = join(temp, 'row-logs');
  mkdirSync(logs);
  const cleanEnv = { ...process.env, NODE_OPTIONS: withoutCounter() };
  for (const name of ['ISSWF_SPAWN_LOG', 'ISSWF_VERIFY_COUNTS', 'ISSWF_VERIFY_PRELOAD']) delete cleanEnv[name];
  const marking = (name, rest = '') => `import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
mkdirSync('ran', { recursive: true });
appendFileSync('ran/${name}', 'x');
${rest}`;
  const starts = (count) =>
    `for (let index = 0; index < ${count}; index += 1) spawnSync(process.execPath, ['-e', '0']);\n`;
  const runs = (name) =>
    existsSync(join(rows, 'ran', name)) ? readFileSync(join(rows, 'ran', name), 'utf8').length : 0;
  const inRows = (...args) => execFileSync('git', gitFixtureArgs(args), { cwd: rows, encoding: 'utf8' }).trim();
  const put = (path, text) => {
    mkdirSync(dirname(join(rows, path)), { recursive: true });
    writeFileSync(join(rows, path), text);
  };
  const newRows = (scripts, limits) => {
    rmSync(rows, { recursive: true, force: true });
    mkdirSync(rows);
    initRepository(rows, ['-b', 'main']);
    inRows('config', 'user.email', 't@example.invalid');
    inRows('config', 'user.name', 'T');
    put('tooling/quality/spawn-counter.mjs', readFileSync(join(source, 'tooling/quality/spawn-counter.mjs'), 'utf8'));
    inRows('add', '-A');
    inRows('commit', '-qm', 'start');
    inRows('update-ref', 'refs/remotes/origin/main', 'HEAD');
    for (const [name, text] of Object.entries(scripts)) put(`tests/${name}.mjs`, text);
    put(budgetFile, budgets(limits));
    inRows('add', '-A');
    inRows('commit', '-qm', 'scripts');
  };

  const names = ['ok', 'zero', 'big', 'empty', 'missing', 'unreadable', 'foreign', 'failed', 'args', 'unlisted'];
  newRows(
    Object.fromEntries(names.map((name) => [name, marking(name)])),
    Object.fromEntries(names.map((name) => [`tests/${name}.mjs`, name === 'big' ? 1 : 10])),
  );
  const listPath = join(logs, 'list.json');
  const entry = (name, log, extra = {}) => {
    const path = join(logs, `${name}.log`);
    if (log !== undefined) writeFileSync(path, log);
    return {
      id: name,
      argv: ['node', `tests/${name}.mjs`, '.'],
      status: 'passed',
      durationMs: 500,
      timeoutSeconds: 2,
      log: path,
      ...extra,
    };
  };
  mkdirSync(join(logs, 'unreadable.log'));
  const entries = [
    entry('ok', 'start\n.\n.\n'),
    entry('zero', 'start\n'),
    entry('big', `start\n${'.\n'.repeat(8)}`),
    entry('empty', ''),
    entry('missing'),
    entry('unreadable'),
    entry('foreign', 'own\n'),
    entry('failed', 'start\n', { status: 'failed' }),
    entry('args', 'start\n', { argv: ['node', 'tests/args.mjs', '.', '--extra'] }),
  ];
  const withList = (text, ...args) => {
    rmSync(join(rows, 'ran'), { recursive: true, force: true });
    if (text !== undefined) writeFileSync(listPath, text);
    else rmSync(listPath, { force: true });
    const result = spawnSync(process.execPath, [tool, rows, ...args], {
      encoding: 'utf8',
      timeout: 120000,
      env: { ...cleanEnv, ISSWF_VERIFY_COUNTS: listPath },
    });
    assert.equal(result.error, undefined);
    return { status: result.status, out: JSON.parse(result.stdout) };
  };
  const fromList = withList(JSON.stringify({ project: rows, checks: entries }));
  assert.deepEqual(
    fromList.out.fromRows,
    ['tests/big.mjs', 'tests/ok.mjs', 'tests/zero.mjs'],
    'a passed row with a log is judged by its count',
  );
  assert.deepEqual(
    names.filter((name) => runs(name) > 0),
    ['empty', 'missing', 'unreadable', 'foreign', 'failed', 'args', 'unlisted'],
    'every other script runs as before',
  );
  assert.deepEqual(fromList.out.scripts['tests/ok.mjs'], { ms: 500, spawns: 2, budget: 10, timeoutShare: 0.25 });
  assert.equal(fromList.out.scripts['tests/zero.mjs'].spawns, 0);
  assert.equal(fromList.status, 1, 'a row over its budget fails the budget check');
  assert.ok(
    fromList.out.failures.length === 1 && fromList.out.failures[0].startsWith('tests/big.mjs: 8 spawns'),
    JSON.stringify(fromList.out.failures),
  );
  const usable = JSON.stringify({ project: rows, checks: entries });
  for (const [label, text, ...args] of [
    ['no list', undefined],
    ['an empty list', ''],
    ['a broken list', '{'],
    ['another project', JSON.stringify({ project: repo, checks: entries })],
    ['--all', usable, '--all'],
  ]) {
    const alone = withList(text, ...args);
    assert.deepEqual(
      names.filter((name) => runs(name) === 1),
      names,
      `${label}: every script runs`,
    );
    assert.deepEqual(alone.out.fromRows ?? [], [], label);
  }

  // A budgeted script that neither changed nor got a new budget is judged by the count of its row, never by its time, and is not started.
  newRows(
    Object.fromEntries(['within', 'over', 'late', 'norow', 'stopped'].map((name) => [name, marking(name)])),
    Object.fromEntries(['within', 'over', 'late', 'norow', 'stopped'].map((name) => [`tests/${name}.mjs`, 1])),
  );
  put('tests/free.mjs', marking('free'));
  inRows('add', '-A');
  inRows('commit', '-qm', 'no budget');
  inRows('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const settled = [
    entry('within', 'start\n.\n'),
    entry('over', `start\n${'.\n'.repeat(8)}`),
    entry('late', 'start\n.\n', { durationMs: 1900 }),
    entry('stopped', `start\n${'.\n'.repeat(8)}`, { status: 'timeout' }),
    entry('free', `start\n${'.\n'.repeat(8)}`),
  ];
  const judged = withList(JSON.stringify({ project: rows, checks: settled }));
  assert.equal(judged.status, 1, 'a row over its budget fails although nothing selected its script');
  assert.equal(judged.out.failures.length, 1, JSON.stringify(judged.out.failures));
  assert.ok(judged.out.failures[0].startsWith('tests/over.mjs: 8 spawns'), judged.out.failures[0]);
  assert.ok(judged.out.failures[0].includes(budgetFile), judged.out.failures[0]);
  assert.deepEqual(judged.out.warnings, [], 'the time of an unselected script is not judged');
  assert.deepEqual(judged.out.measured, []);
  assert.deepEqual(judged.out.fromRows, []);
  assert.deepEqual(judged.out.countOnly, ['tests/late.mjs', 'tests/over.mjs', 'tests/within.mjs']);
  assert.ok(!existsSync(join(rows, 'ran')), 'no script is started for a count');
  const inBudget = withList(JSON.stringify({ project: rows, checks: settled.filter(({ id }) => id !== 'over') }));
  assert.equal(inBudget.status, 0, JSON.stringify(inBudget.out.failures));
  const unlisted = withList(undefined);
  assert.equal(unlisted.status, 0);
  assert.deepEqual(unlisted.out.scripts, {});

  // The real runner with the real budget check: each passed row runs its script once, and a failed or timed-out row is measured again.
  newRows(
    {
      pass: marking('pass', starts(2)),
      quiet: marking('quiet'),
      over: marking('over', starts(8)),
      fails: marking('fails', 'process.exit(1);\n'),
      slow: marking('slow', 'setTimeout(() => {}, 5500);\n'),
    },
    Object.fromEntries(
      ['pass', 'quiet', 'over', 'fails', 'slow'].map((name) => [`tests/${name}.mjs`, name === 'over' ? 1 : 10]),
    ),
  );
  const rowOf = (name, extra = {}) => ({
    id: name,
    argv: ['node', `tests/${name}.mjs`, '.'],
    platforms: [process.platform],
    cost: 'job',
    covers: [],
    timeoutSeconds: 60,
    ...extra,
  });
  put(
    'tools/budget.mjs',
    `import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const result = spawnSync(process.execPath, [${JSON.stringify(tool)}, '.'], { encoding: 'utf8' });
writeFileSync('report.json', result.stdout);
process.exitCode = result.status;
`,
  );
  put(
    '.factory/verification.json',
    `${JSON.stringify({
      schemaVersion: 1,
      derivedFrom: [],
      checks: [
        rowOf('pass'),
        rowOf('quiet'),
        rowOf('over'),
        rowOf('fails'),
        rowOf('slow', { timeoutSeconds: 4 }),
        {
          ...rowOf('pass'),
          id: 'test-budgets',
          argv: ['node', 'tools/budget.mjs'],
          counts: 'tooling/quality/spawn-counter.mjs',
          exclusive: true,
        },
      ],
    })}\n`,
  );
  inRows('add', '-A');
  inRows('commit', '-qm', 'rows');
  const whole = spawnSync(
    process.execPath,
    [join(source, 'tools/isswf-verify.mjs'), '--project', rows, '--base', 'HEAD', '--tier', 'job', '--no-stamp'],
    { encoding: 'utf8', timeout: 120000, env: cleanEnv },
  );
  assert.equal(whole.error, undefined);
  assert.deepEqual(
    JSON.parse(whole.stdout).results.map(({ checkId, status }) => [checkId, status]),
    [
      ['pass', 'passed'],
      ['quiet', 'passed'],
      ['over', 'passed'],
      ['fails', 'failed'],
      ['slow', 'timeout'],
      ['test-budgets', 'failed'],
    ],
  );
  assert.deepEqual(
    ['pass', 'quiet', 'over', 'fails', 'slow'].map((name) => runs(name)),
    [1, 1, 1, 2, 2],
    'a passed row is not run again; a failed or timed-out one is',
  );
  const report = JSON.parse(readFileSync(join(rows, 'report.json'), 'utf8'));
  assert.deepEqual(report.fromRows, ['tests/over.mjs', 'tests/pass.mjs', 'tests/quiet.mjs']);
  assert.equal(report.scripts['tests/pass.mjs'].spawns, 2);
  assert.deepEqual(
    report.failures.map((failure) => failure.split(/[:\n]/u)[0]),
    ['FAILED tests/fails.mjs', 'tests/over.mjs'],
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log('check-test-budgets: PASS');
