import { chmod, mkdir, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const BUDGET_FILE = 'tooling/quality/test-budgets.json';
const TOLERANCE_RATIO = 0.1;
const TOLERANCE_MINIMUM = 5;
const WARN_SHARE = 0.5;
const FAIL_SHARE = 0.8;
// ISSWF_CHECK_CONCURRENCY=1 runs the scripts one at a time in order. The default stops at 4: with 11 scripts at once on a 12-core
// Windows machine the Git-heavy scripts outran the 300 s per-script timeout.
const DEFAULT_CONCURRENCY_CAP = 4;

/** The pool width a run uses, throwing on an ISSWF_CHECK_CONCURRENCY that is not a positive integer. */
export function poolConcurrency(env, available = availableParallelism()) {
  const override = env.ISSWF_CHECK_CONCURRENCY;
  if (override === undefined) return Math.max(1, Math.min(DEFAULT_CONCURRENCY_CAP, available - 1));
  if (!/^[1-9]\d*$/u.test(override))
    throw new Error(`ISSWF_CHECK_CONCURRENCY must be a positive integer, got ${JSON.stringify(override)}`);
  return Number(override);
}

// Runs every task through a pool of `limit` workers. A failed task never stops the others, so one run reports every failure.
export async function runPool(tasks, limit, summarize = (text) => text) {
  const results = new Map();
  const failures = [];
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const task = tasks[next++];
      try {
        results.set(task.key, summarize(await task.run()));
      } catch (error) {
        failures.push(`FAILED ${task.label}\n${error.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return { results, failures };
}

// ISSWF_CHECK_BUDGETS=off turns budget and timeout-margin failures into warnings; the quality workflow never sets it, and the manual measure-check-quality workflow does so to keep `scripts` in the report.
export function budgetsEnforced(env) {
  const value = env.ISSWF_CHECK_BUDGETS;
  if (value === undefined) return true;
  if (value !== 'off') throw new Error(`ISSWF_CHECK_BUDGETS must be "off" when set, got ${JSON.stringify(value)}`);
  return false;
}

// The variables that make a script and every Node process below it append one line per process start to `logFile`.
export function countingEnvironment(source, logFile, env) {
  const preload = `--import=${pathToFileURL(join(source, 'tooling/quality/spawn-counter.mjs')).href}`;
  return { NODE_OPTIONS: [env.NODE_OPTIONS, preload].filter(Boolean).join(' '), ISSWF_SPAWN_LOG: logFile };
}

export async function countSpawns(logFile) {
  const text = await readFile(logFile, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  return startsIn(text);
}

/** The process starts a counting log records, leaving out the `start` line of each watched Node process. */
const startsIn = (text) => text.split('\n').filter((line) => line === '.').length;

/**
 * The finished checks in the list that `isswf-verify` wrote for its run of the project `source`, each with the text of its `log`
 * and whether it is `clean`: every temporary folder that the counter gave it is empty. Undefined without a list. A list that cannot
 * be read, or of another project, gives none, so every script runs. It removes nothing, because another check reads the same folders.
 */
export async function finishedRows(source, list) {
  if (!list) return undefined;
  try {
    const { project, checks } = JSON.parse(await readFile(list, 'utf8'));
    if ((await realpath(project)) !== (await realpath(source)) || !Array.isArray(checks)) return [];
    return await Promise.all(
      checks.map(async (row) => {
        const log = await readFile(row.log, 'utf8').catch(() => '');
        const folders = [...log.matchAll(/^folder (.+)$/gmu)].map((match) => match[1]);
        const left = await Promise.all(folders.map((folder) => readdir(folder).catch(() => ['unreadable'])));
        return { ...row, log, clean: folders.length > 0 && left.flat().length === 0 };
      }),
    );
  } catch {
    return [];
  }
}

const rowOf = (script, rows) =>
  rows?.find(
    ({ argv }) =>
      argv?.[0] === 'node' && argv[1] === script && (argv.length === 2 || (argv.length === 3 && argv[2] === '.')),
  );

/** The measurement of a script taken from the row that ran it, or undefined when the row did not pass or left nothing to count. */
export function fromRow(script, rows) {
  const row = rowOf(script, rows);
  if (row?.status !== 'passed' || !(row.durationMs >= 0) || !(row.timeoutSeconds > 0)) return undefined;
  // A log without a line of the counter is a script it never watched, which is not a count of zero.
  if (!/^(?:start|\.)$/mu.test(row.log)) return undefined;
  return { ms: row.durationMs, spawns: startsIn(row.log), timeoutMs: row.timeoutSeconds * 1000, budgeted: true };
}

/**
 * The measurement of a script that need not run again with `args`, because its row ran the same command on the project `source`,
 * passed and left nothing in the temporary folder it had. The row ran beside others and with a limit of its own, so its time is
 * not judged.
 */
export function cleanRow(script, args, source, rows) {
  if (!isDeepStrictEqual(args, [source])) return undefined;
  const measurement = rowOf(script, rows)?.clean ? fromRow(script, rows) : undefined;
  return measurement && { ...measurement, timed: false };
}

const LEFTOVERS_NAMED = 5;

// Every variable read for the temporary folder: `TMPDIR` on Linux and macOS, `TEMP` and `TMP` on Windows.
export const temporaryEnvironment = (folder) => ({ TMPDIR: folder, TEMP: folder, TMP: folder });

// Runs `run` with a new temporary folder `folder` and rejects, naming `label`, when something is left in it. A failure of `run` stays first.
export async function runInTemporaryFolder(folder, label, run) {
  await mkdir(folder);
  const [outcome] = await Promise.allSettled([run(temporaryEnvironment(folder))]);
  const left = (await readdir(folder)).sort();
  if (left.length > 0) {
    const named = left.slice(0, LEFTOVERS_NAMED).join(', ');
    const more = left.length > LEFTOVERS_NAMED ? ` and ${left.length - LEFTOVERS_NAMED} more` : '';
    const message = `${label} left ${left.length} ${left.length === 1 ? 'entry' : 'entries'} in its temporary folder: ${named}${more}`;
    throw outcome.status === 'rejected'
      ? new Error(`${outcome.reason.message}\n${message}`, { cause: outcome.reason })
      : new Error(message);
  }
  if (outcome.status === 'rejected') throw outcome.reason;
  return outcome.value;
}

// A test can leave a folder without write permission, whose entries cannot be removed. A link is not a directory entry here, so
// nothing it points to changes.
async function makeWritable(folder) {
  await chmod(folder, 0o700);
  for (const entry of await readdir(folder, { withFileTypes: true }))
    if (entry.isDirectory()) await makeWritable(join(folder, entry.name));
}

export async function removeRunFolder(folder) {
  await makeWritable(folder);
  await rm(folder, { recursive: true, force: true, maxRetries: 5 });
}

// A budget is a number, or { win32, linux } when the count differs by platform (for example, Bun-only paths); other platforms use the linux value.
function budgetFor(budgets, script, platform) {
  if (!Object.hasOwn(budgets, script)) return null;
  const entry = budgets[script];
  return typeof entry === 'number' ? entry : (entry[platform] ?? entry.linux ?? null);
}

// measurements: { [script]: { ms, spawns, timeoutMs, budgeted, timed } }; budgets: { [script]: max spawns | { win32, linux } }.
// `timed: false` leaves the timeout share out of the judgment and still reports it.
// A script that is not budgeted (a tool or check whose spawn count depends on Git history or the environment) reports its spawns and timeout share only.
export function evaluateScripts(measurements, budgets, { enforce = true, platform = process.platform } = {}) {
  const scripts = {};
  const violations = [];
  const warnings = [];
  for (const [script, { ms, spawns, timeoutMs, budgeted, timed = true }] of Object.entries(measurements)) {
    const budget = budgeted ? budgetFor(budgets, script, platform) : null;
    const share = ms / timeoutMs;
    scripts[script] = { ms, spawns, budget, timeoutShare: Math.round(share * 1000) / 1000 };
    if (budgeted && budget === null) {
      violations.push(`${script}: ${spawns} spawns and no entry in ${BUDGET_FILE}; add "${script}": ${spawns}`);
    } else if (budgeted && spawns > Math.floor(budget + Math.max(budget * TOLERANCE_RATIO, TOLERANCE_MINIMUM))) {
      violations.push(
        `${script}: ${spawns} spawns exceed its budget of ${budget} by more than ${TOLERANCE_RATIO * 100} % or ${TOLERANCE_MINIMUM} spawns, whichever is larger; remove the extra spawns, or raise "${script}" in ${BUDGET_FILE} when the increase is intended`,
      );
    }
    if (!timed) continue;
    const percent = `${Math.round(share * 100)} % of its ${timeoutMs / 1000} s timeout`;
    if (share > FAIL_SHARE)
      violations.push(`${script}: took ${percent}, above ${FAIL_SHARE * 100} %; split or speed up the script`);
    else if (share > WARN_SHARE) warnings.push(`${script}: took ${percent}, above ${WARN_SHARE * 100} %`);
  }
  return enforce
    ? { scripts, failures: violations, warnings }
    : { scripts, failures: [], warnings: [...violations, ...warnings] };
}
