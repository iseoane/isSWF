import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUDGET_FILE = 'tooling/quality/test-budgets.json';
const TOLERANCE_RATIO = 0.1;
const TOLERANCE_MINIMUM = 5;
const WARN_SHARE = 0.5;
const FAIL_SHARE = 0.8;

// ISSWF_CHECK_BUDGETS=off turns budget and timeout-margin failures into warnings; CI never sets it.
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

// measurements: { [script]: { ms, spawns, timeoutMs } }; budgets: { [script]: max spawns }.
export function evaluateScripts(measurements, budgets, { enforce = true } = {}) {
  const scripts = {};
  const violations = [];
  const warnings = [];
  for (const [script, { ms, spawns, timeoutMs }] of Object.entries(measurements)) {
    const budget = Object.hasOwn(budgets, script) ? budgets[script] : null;
    const share = ms / timeoutMs;
    scripts[script] = { ms, spawns, budget, timeoutShare: Math.round(share * 1000) / 1000 };
    if (budget === null) {
      violations.push(`${script}: ${spawns} spawns and no entry in ${BUDGET_FILE}; add "${script}": ${spawns}`);
    } else if (spawns > Math.floor(budget + Math.max(budget * TOLERANCE_RATIO, TOLERANCE_MINIMUM))) {
      violations.push(`${script}: ${spawns} spawns exceed its budget of ${budget} by more than ${TOLERANCE_RATIO * 100} % or ${TOLERANCE_MINIMUM} spawns, whichever is larger; remove the extra spawns, or raise "${script}" in ${BUDGET_FILE} when the increase is intended`);
    }
    const percent = `${Math.round(share * 100)} % of its ${timeoutMs / 1000} s timeout`;
    if (share > FAIL_SHARE) violations.push(`${script}: took ${percent}, above ${FAIL_SHARE * 100} %; split or speed up the script`);
    else if (share > WARN_SHARE) warnings.push(`${script}: took ${percent}, above ${WARN_SHARE * 100} %`);
  }
  return enforce ? { scripts, failures: violations, warnings } : { scripts, failures: [], warnings: [...violations, ...warnings] };
}
