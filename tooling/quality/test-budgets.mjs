import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUDGET_FILE = 'tooling/quality/test-budgets.json';
const TOLERANCE_RATIO = 0.1;
const TOLERANCE_MINIMUM = 5;
const WARN_SHARE = 0.5;
const FAIL_SHARE = 0.8;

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
  const text = await readFile(logFile, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  return text.split('\n').length - 1;
}

// A budget is a number, or { win32, linux } when the count differs by platform (for example, Bun-only paths); other platforms use the linux value.
function budgetFor(budgets, script, platform) {
  if (!Object.hasOwn(budgets, script)) return null;
  const entry = budgets[script];
  return typeof entry === 'number' ? entry : (entry[platform] ?? entry.linux ?? null);
}

// measurements: { [script]: { ms, spawns, timeoutMs, budgeted } }; budgets: { [script]: max spawns | { win32, linux } }.
// A script that is not budgeted (a tool or check whose spawn count depends on Git history or the environment) reports its spawns and timeout share only.
export function evaluateScripts(measurements, budgets, { enforce = true, platform = process.platform } = {}) {
  const scripts = {};
  const violations = [];
  const warnings = [];
  for (const [script, { ms, spawns, timeoutMs, budgeted }] of Object.entries(measurements)) {
    const budget = budgeted ? budgetFor(budgets, script, platform) : null;
    const share = ms / timeoutMs;
    scripts[script] = { ms, spawns, budget, timeoutShare: Math.round(share * 1000) / 1000 };
    if (budgeted && budget === null) {
      violations.push(`${script}: ${spawns} spawns and no entry in ${BUDGET_FILE}; add "${script}": ${spawns}`);
    } else if (budgeted && spawns > Math.floor(budget + Math.max(budget * TOLERANCE_RATIO, TOLERANCE_MINIMUM))) {
      violations.push(`${script}: ${spawns} spawns exceed its budget of ${budget} by more than ${TOLERANCE_RATIO * 100} % or ${TOLERANCE_MINIMUM} spawns, whichever is larger; remove the extra spawns, or raise "${script}" in ${BUDGET_FILE} when the increase is intended`);
    }
    const percent = `${Math.round(share * 100)} % of its ${timeoutMs / 1000} s timeout`;
    if (share > FAIL_SHARE) violations.push(`${script}: took ${percent}, above ${FAIL_SHARE * 100} %; split or speed up the script`);
    else if (share > WARN_SHARE) warnings.push(`${script}: took ${percent}, above ${WARN_SHARE * 100} %`);
  }
  return enforce ? { scripts, failures: violations, warnings } : { scripts, failures: [], warnings: [...violations, ...warnings] };
}
