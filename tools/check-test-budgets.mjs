#!/usr/bin/env node
// Standalone spawn-budget check for the scripts under tests/, applying the rule and the counting preload of tools/check-quality.mjs
// without running the whole suite. It measures the top-level test scripts changed since the merge base with origin/main, including one
// without a budget entry, and every budgeted script when `--all` is passed, when that base cannot be resolved, or when the budget file itself changed.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUDGET_FILE, countingEnvironment, countSpawns, evaluateScripts } from '../tooling/quality/test-budgets.mjs';

const OUTPUT_LIMIT = 4 * 1024 * 1024;
const TAIL_BYTES = 2048;
// The same per-script timeouts tools/check-quality.mjs uses, so a timeout share means the same thing here.
const WINDOWS_TIMEOUT = 300000;
const LONG_TIMEOUTS = new Map([['tests/release-package.mjs', 900000]]);
const timeoutFor = script => (process.platform === 'win32' ? LONG_TIMEOUTS.get(script) ?? WINDOWS_TIMEOUT : 60000);

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const budgets = JSON.parse(readFileSync(join(source, BUDGET_FILE), 'utf8'));
const git = (...args) => spawnSync('git', args, { cwd: source, encoding: 'utf8', timeout: 30000 });

/** The paths changed between origin/main's merge base and HEAD plus tracked working-tree changes, or undefined when Git cannot list them. */
function changedPaths() {
  const base = git('merge-base', 'HEAD', 'refs/remotes/origin/main').stdout?.trim();
  if (base === undefined || base === '') return undefined;
  const lists = [['diff', '--name-only', '--no-renames', '-z', base, 'HEAD'], ['diff', '--name-only', '--no-renames', '-z', 'HEAD']].map(args => git(...args));
  if (lists.some(list => list.status !== 0)) return undefined;
  return lists.flatMap(list => list.stdout.split('\0').filter(Boolean));
}

const changed = process.argv.includes('--all') ? undefined : changedPaths();
// An unreadable change list selects more scripts, never fewer.
const everyBudgeted = changed === undefined || changed.includes(BUDGET_FILE);
// A changed top-level test is measured even without a budget entry, so the run reports the missing entry instead of skipping the script.
const changedTests = (changed ?? []).filter(path => /^tests\/[^/]+\.mjs$/u.test(path));
const scripts = [...new Set([...Object.keys(budgets).filter(script => everyBudgeted || changed.includes(script)), ...changedTests])].sort();
const tail = bytes => (bytes ?? Buffer.alloc(0)).subarray(-TAIL_BYTES).toString('utf8');

// A caller that already counts spawns (tools/check-quality.mjs through the test that runs this tool) leaves its preload in NODE_OPTIONS;
// inheriting it would count every start twice, so only this run's preload is passed on.
const inherited = (process.env.NODE_OPTIONS ?? '').split(/\s+/u).filter(token => !token.includes('spawn-counter.mjs')).join(' ');
const baseEnvironment = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', NODE_OPTIONS: inherited };

const directory = mkdtempSync(join(tmpdir(), 'isswf-test-budgets-'));
const measurements = {};
const failures = [];
try {
  for (const script of scripts) {
    const logFile = join(directory, `${script.replace(/[\\/]/gu, '-')}.log`);
    const timeoutMs = timeoutFor(script);
    const started = performance.now();
    const result = spawnSync(process.execPath, [join(source, script), source], {
      cwd: source, shell: false, windowsHide: true, encoding: 'buffer', maxBuffer: OUTPUT_LIMIT, timeout: timeoutMs,
      env: { ...baseEnvironment, ...countingEnvironment(source, logFile, baseEnvironment) },
    });
    measurements[script] = { ms: Math.round(performance.now() - started), spawns: await countSpawns(logFile), timeoutMs, budgeted: true };
    // A script that does not pass is reported instead of judged, so a budget never hides a real failure nor is read from a partial run.
    if (result.status !== 0 || result.error !== undefined) failures.push(`FAILED ${script}\n${result.error?.code === 'ETIMEDOUT' ? `stopped after ${timeoutMs / 1000} s\n` : ''}${tail(result.stdout)}${tail(result.stderr)}`);
  }
} finally {
  rmSync(directory, { recursive: true, force: true, maxRetries: 5 });
}

const evaluation = evaluateScripts(measurements, budgets);
if (evaluation.warnings.length > 0) console.error(['budget warnings:', ...evaluation.warnings].join('\n'));
console.log(JSON.stringify({ status: failures.length + evaluation.failures.length === 0 ? 'PASS' : 'FAIL', measured: scripts, scripts: evaluation.scripts, failures: [...failures, ...evaluation.failures], warnings: evaluation.warnings }, null, 2));
if (failures.length + evaluation.failures.length > 0) process.exitCode = 1;
