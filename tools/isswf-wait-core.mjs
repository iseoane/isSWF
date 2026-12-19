// No Node imports: the wait loop takes its clock and file reads, so a test drives it without sleeping.

// What isswf-verify reports for a check that did not pass. `ok: true` does not say the checks passed, because a failed check leaves it true; `ok: false` always means the tier did not pass.
const TIER_FAILURES = new Set(['failed', 'timeout', 'refused', 'unavailable']);
const DEFAULT_INTERVAL_SECONDS = 5;

/** `{ timeoutMs, intervalMs, targets }` from `--timeout <seconds> [--interval <seconds>] <target>...`; throws on a bad call. */
export function parseArgs(argv) {
  let timeout;
  let interval = DEFAULT_INTERVAL_SECONDS;
  const targets = [];
  const seconds = (flag, value) => {
    const n = Number(value);
    if (value === undefined || value === '' || !Number.isFinite(n) || n <= 0)
      throw new Error(`${flag} needs a positive number of seconds`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--timeout') timeout = seconds('--timeout', argv[++i]);
    else if (argv[i] === '--interval') interval = seconds('--interval', argv[++i]);
    else if (argv[i].startsWith('--')) throw new Error(`unknown option ${argv[i]}`);
    else targets.push(argv[i]);
  }
  if (timeout === undefined) throw new Error('--timeout <seconds> is required');
  if (!targets.length) throw new Error('name at least one record directory or result file');
  return { timeoutMs: timeout * 1000, intervalMs: interval * 1000, targets };
}

/** The result file of a target: a `.json` path is the file itself, anything else is a record directory holding `result.json`. */
function resultPath(target) {
  if (/\.json$/iu.test(target)) return target;
  const separator = target.includes('\\') && !target.includes('/') ? '\\' : '/';
  return `${target.replace(/[\\/]+$/u, '')}${separator}result.json`;
}

/**
 * The outcome one result file reports, or undefined while it is not a result yet (a partial write or an unknown shape).
 * A dispatch result reports its `status`, a tier result the JSON `isswf-verify` prints, and either may carry an `exitCode`.
 */
function classify(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (value === null || typeof value !== 'object') return undefined;
  const exitCode = Number.isInteger(value.exitCode) ? { exitCode: value.exitCode } : {};
  if (typeof value.status === 'string')
    return {
      status: value.status === 'finished' || value.status === 'timeout' ? value.status : 'failed',
      result: value.status,
      ...exitCode,
    };
  if (exitCode.exitCode !== undefined) return { status: exitCode.exitCode === 0 ? 'finished' : 'failed', ...exitCode };
  if (value.ok === false) return { status: 'failed' };
  if (Array.isArray(value.results))
    return { status: value.results.some((check) => TIER_FAILURES.has(check?.status)) ? 'failed' : 'finished' };
  return undefined;
}

/**
 * Polls every target until each has a result or `timeoutMs` passes. `read(path)` returns the file's text or undefined;
 * `now()` and `sleep(ms)` are the clock. A run with no result at the deadline is `timeout`; `ok` is true when every run finished.
 */
export async function waitForRuns(targets, { timeoutMs, intervalMs, read, now, sleep }) {
  const deadline = now() + timeoutMs;
  const runs = targets.map((target) => ({ target, path: resultPath(target) }));
  const pending = new Set(runs);
  for (;;) {
    for (const run of pending) {
      const text = await read(run.path);
      const outcome = text === undefined ? undefined : classify(text);
      if (outcome) {
        Object.assign(run, outcome);
        pending.delete(run);
      }
    }
    if (!pending.size) break;
    const remaining = deadline - now();
    if (remaining <= 0) {
      for (const run of pending) run.status = 'timeout';
      break;
    }
    await sleep(Math.min(intervalMs, remaining));
  }
  return { ok: runs.every((run) => run.status === 'finished'), runs };
}
