#!/usr/bin/env node
// Standalone spawn-budget check for the scripts under tests/, applying the rule and the counting preload of tools/check-quality.mjs
// without running the whole suite. It measures the top-level test scripts changed since the merge base with the configured base branch's origin ref that the quality
// run also budgets or lists in its test table, including one without a budget entry, and the scripts whose budget entry is new or different from
// the one at that base. It measures every budgeted script when `--all` is passed, when that base cannot be resolved or its budgets file cannot be
// read, or when the counting preload, the budget rule, this tool or a test helper changed. `tools/check-quality.mjs` applies every budget.
// Under `isswf-verify`, a selected script that a row of the same run already ran and passed is judged by that run's count. Every other
// budgeted script with such a row is judged by its count alone, because a change outside tests/ can also move it.
import { execFile, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, promisify } from 'node:util';
import {
  BUDGET_FILE,
  countingEnvironment,
  countSpawns,
  evaluateScripts,
  poolConcurrency,
  runPool,
  startsIn,
} from '../tooling/quality/test-budgets.mjs';
import { BASE_BRANCH_CONFIG, baseBranchRef, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';

const execFileAsync = promisify(execFile);
const OUTPUT_LIMIT = 4 * 1024 * 1024;
const TAIL_BYTES = 2048;
// The same per-script timeouts tools/check-quality.mjs uses, so a timeout share means the same thing here.
const timeoutMs = process.platform === 'win32' ? 900000 : 60000;

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const budgets = JSON.parse(readFileSync(join(source, BUDGET_FILE), 'utf8'));
const git = (...args) => spawnSync('git', args, { cwd: source, encoding: 'utf8', timeout: 30000 });
let concurrency;
try {
  concurrency = poolConcurrency(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

/** The merge base of HEAD and the configured base branch, or undefined when Git cannot resolve it. */
function mergeBase() {
  const baseRef = baseBranchRef(configuredBaseBranchFromResult(git('config', '--get', BASE_BRANCH_CONFIG)));
  return git('merge-base', 'HEAD', baseRef).stdout?.trim() || undefined;
}

/** The paths changed between the merge base and HEAD plus tracked working-tree changes, or undefined when Git cannot list them. */
function changedPaths(base) {
  const lists = [
    ['diff', '--name-only', '--no-renames', '-z', base, 'HEAD'],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD'],
  ].map((args) => git(...args));
  if (lists.some((list) => list.status !== 0)) return undefined;
  return lists.flatMap((list) => list.stdout.split('\0').filter(Boolean));
}

const base = process.argv.includes('--all') ? undefined : mergeBase();
const changed = base === undefined ? undefined : changedPaths(base);
// A change to the counting preload, the budget rule, this tool or a test helper can move any script's count, so every budgeted script is measured.
const SHARED_PATHS = [
  'tooling/quality/spawn-counter.mjs',
  'tooling/quality/test-budgets.mjs',
  'tools/check-test-budgets.mjs',
];
// An unreadable change list selects more scripts, never fewer.
const everyBudgeted =
  changed === undefined || changed.some((path) => SHARED_PATHS.includes(path) || path.startsWith('tests/support/'));
/** The budgets file at the merge base, or undefined when Git cannot show it or it is not JSON, so that every entry counts as new. */
function budgetsAtBase() {
  const shown = git('show', `${base}:${BUDGET_FILE}`);
  if (shown.status !== 0) return undefined;
  try {
    return JSON.parse(shown.stdout);
  } catch {
    return undefined;
  }
}
const previousBudgets = changed?.includes(BUDGET_FILE) ? budgetsAtBase() : budgets;
// The entry is compared whole, so a new count for either platform measures the script on this one.
const editedBudget = (script) => !isDeepStrictEqual(previousBudgets?.[script], budgets[script]);
// The quality run's test table names the tests it budgets; a CI-only test outside it is not measured here. An unreadable table leaves every
// changed test eligible, so the run measures more, never fewer.
function qualityTestTable() {
  try {
    const table = readFileSync(join(source, 'tools/check-quality.mjs'), 'utf8').match(
      /const testTable = \[([\s\S]*?)\];/u,
    )?.[1];
    return table === undefined
      ? undefined
      : new Set([...table.matchAll(/'(tests\/[^']+\.mjs)'/gu)].map((match) => match[1]));
  } catch {
    return undefined;
  }
}
// The test paths tracked at HEAD; a deleted or renamed-away test is in the change list but not here, so it is not measured. An unreadable
// listing leaves every path eligible, so the run measures more, never fewer.
function testPathsAtHead() {
  const listed = git('ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', 'tests');
  return listed.status === 0 ? new Set(listed.stdout.split('\0').filter(Boolean)) : undefined;
}
const testTable = qualityTestTable();
const headPaths = testPathsAtHead();
const inTable = (path) => testTable === undefined || testTable.has(path);
const existsAtHead = (path) => headPaths === undefined || headPaths.has(path);
// A changed top-level test in the quality run's table is measured even without a budget entry, so the run reports the missing entry instead
// of skipping the script; a CI-only test outside the table is not measured.
const changedTests = (changed ?? []).filter((path) => /^tests\/[^/]+\.mjs$/u.test(path) && inTable(path));
const scripts = [
  ...new Set([
    ...Object.keys(budgets).filter((script) => everyBudgeted || changed.includes(script) || editedBudget(script)),
    ...changedTests,
  ]),
]
  .filter(existsAtHead)
  .sort();
const tail = (bytes) => (bytes ?? Buffer.alloc(0)).subarray(-TAIL_BYTES).toString('utf8');

// A caller that already counts spawns (tools/check-quality.mjs through the test that runs this tool) leaves its preload in NODE_OPTIONS;
// inheriting it would count every start twice, so only this run's preload is passed on.
const inherited = (process.env.NODE_OPTIONS ?? '')
  .split(/\s+/u)
  .filter((token) => !token.includes('spawn-counter.mjs'))
  .join(' ');
const baseEnvironment = {
  ...process.env,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
  NODE_OPTIONS: inherited,
};
// The list and the preload name belong to the run that started this tool, not to the scripts it starts.
delete baseEnvironment.ISSWF_VERIFY_COUNTS;
delete baseEnvironment.ISSWF_VERIFY_PRELOAD;

/** The measurement of a script taken from the row that ran it, or undefined when the row did not pass or left nothing to count. */
function fromRow(script, rows) {
  const row = rows.find(
    ({ argv }) =>
      argv?.[0] === 'node' && argv[1] === script && (argv.length === 2 || (argv.length === 3 && argv[2] === '.')),
  );
  if (row?.status !== 'passed' || !(row.durationMs >= 0) || !(row.timeoutSeconds > 0)) return undefined;
  let log;
  try {
    log = readFileSync(row.log, 'utf8');
  } catch {
    return undefined;
  }
  // A log without a line of the counter is a script it never watched, which is not a count of zero.
  if (!/^(?:start|\.)$/mu.test(log)) return undefined;
  return { ms: row.durationMs, spawns: startsIn(log), timeoutMs: row.timeoutSeconds * 1000, budgeted: true };
}

// The finished checks of the surrounding `isswf-verify` run for this project. Anything unreadable gives none, so every script runs.
function finishedRows() {
  const path = process.env.ISSWF_VERIFY_COUNTS;
  if (!path || process.argv.includes('--all')) return undefined;
  try {
    const { project, checks } = JSON.parse(readFileSync(path, 'utf8'));
    return realpathSync.native(project) === realpathSync.native(source) && Array.isArray(checks) ? checks : [];
  } catch {
    return [];
  }
}

const directory = mkdtempSync(join(tmpdir(), 'isswf-test-budgets-'));
const measurements = {};
// A script that does not pass is reported instead of judged, so a budget never hides a real failure nor is read from a partial run.
async function measure(script) {
  const logFile = join(directory, `${script.replace(/[\\/]/gu, '-')}.log`);
  const started = performance.now();
  try {
    await execFileAsync(process.execPath, [join(source, script), source], {
      cwd: source,
      windowsHide: true,
      encoding: 'buffer',
      maxBuffer: OUTPUT_LIMIT,
      timeout: timeoutMs,
      env: { ...baseEnvironment, ...countingEnvironment(source, logFile, baseEnvironment) },
    });
  } catch (error) {
    throw new Error(
      `${error.killed ? `stopped after ${timeoutMs / 1000} s\n` : ''}${tail(error.stdout)}${tail(error.stderr)}`,
      { cause: error },
    );
  }
  measurements[script] = {
    ms: Math.round(performance.now() - started),
    spawns: await countSpawns(logFile),
    timeoutMs,
    budgeted: true,
  };
}
const rows = finishedRows();
const counted =
  rows === undefined
    ? []
    : scripts.filter((script) => {
        const measurement = fromRow(script, rows);
        if (measurement) measurements[script] = measurement;
        return measurement !== undefined;
      });
// These scripts ran beside other rows, so their time says little; only their count is judged, and none of them is started.
const countOnly = Object.keys(budgets)
  .filter((script) => rows !== undefined && !scripts.includes(script) && existsAtHead(script))
  .filter((script) => {
    const measurement = fromRow(script, rows);
    if (measurement) measurements[script] = { ...measurement, timed: false };
    return measurement !== undefined;
  })
  .sort();
// The same pool and pool width as tools/check-quality.mjs, so a set of changed scripts costs one round of measurements instead of one run each.
let failures = [];
try {
  ({ failures } = await runPool(
    scripts
      .filter((script) => !counted.includes(script))
      .map((script) => ({ key: script, label: script, run: () => measure(script) })),
    concurrency,
  ));
  // The pool finishes in completion order; sorting keeps the report the same between runs.
  failures.sort();
} finally {
  rmSync(directory, { recursive: true, force: true, maxRetries: 5 });
}

const evaluation = evaluateScripts(
  Object.fromEntries(
    [...scripts, ...countOnly]
      .filter((script) => Object.hasOwn(measurements, script))
      .map((script) => [script, measurements[script]]),
  ),
  budgets,
);
if (evaluation.warnings.length > 0) console.error(['budget warnings:', ...evaluation.warnings].join('\n'));
console.log(
  JSON.stringify(
    {
      status: failures.length + evaluation.failures.length === 0 ? 'PASS' : 'FAIL',
      measured: scripts,
      ...(rows === undefined ? {} : { fromRows: counted, countOnly }),
      scripts: evaluation.scripts,
      failures: [...failures, ...evaluation.failures],
      warnings: evaluation.warnings,
    },
    null,
    2,
  ),
);
if (failures.length + evaluation.failures.length > 0) process.exitCode = 1;
