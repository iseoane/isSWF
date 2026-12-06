import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { verifyPackage } from './factory-package.mjs';
import { unrunTests } from '../tooling/quality/unrun-tests.mjs';
import { coverageEnforced, coverageRefusal } from '../tooling/quality/coverage-mode.mjs';
import { BUDGET_FILE, budgetsEnforced, countingEnvironment, countSpawns, evaluateScripts } from '../tooling/quality/test-budgets.mjs';

const execFileAsync = promisify(execFile);
const source = resolve(process.argv[2] || dirname(dirname(fileURLToPath(import.meta.url))));
const SUMMARY_LIMIT = 400;
// ISSWF_CHECK_CONCURRENCY=1 runs the checks one at a time in table order. The default stops at 4: with 11 scripts at once on a 12-core
// Windows machine the Git-heavy scripts outran the 300 s per-script timeout.
const DEFAULT_CONCURRENCY_CAP = 4;
const override = process.env.ISSWF_CHECK_CONCURRENCY;
if (override !== undefined && !/^[1-9]\d*$/u.test(override)) {
  console.error(`ISSWF_CHECK_CONCURRENCY must be a positive integer, got ${JSON.stringify(override)}`);
  process.exit(1);
}
let enforceBudgets;
let enforceCoverage;
try {
  enforceBudgets = budgetsEnforced(process.env);
  enforceCoverage = coverageEnforced(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const concurrency = override === undefined ? Math.max(1, Math.min(DEFAULT_CONCURRENCY_CAP, availableParallelism() - 1)) : Number(override);

const timeoutFor = win32Timeout => (process.platform === 'win32' ? win32Timeout : 60000);
async function run(binary, args, win32Timeout = 300000, env = {}) {
  try {
    const { stdout } = await execFileAsync(binary, args, {
      cwd: source, encoding: 'utf8', timeout: timeoutFor(win32Timeout), maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', ...env },
    });
    return stdout.trim();
  } catch (error) {
    const reason = error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' ? 'output exceeded the 4 MiB buffer\n' : error.killed ? `timed out (signal ${error.signal})\n` : '';
    throw new Error(`${binary} ${args.join(' ')}\n${reason}${error.message}\n${error.stderr ?? ''}\n${error.stdout ?? ''}`, { cause: error });
  }
}
const summarize = text => (text.length > SUMMARY_LIMIT ? `${text.slice(0, SUMMARY_LIMIT)}... (${text.length - SUMMARY_LIMIT} more characters)` : text);

// Runs every task through a pool of `limit` workers. A failed task never stops the others, so one run reports every failure.
async function runPool(tasks, limit) {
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
function reportFailures(failures) {
  if (failures.length === 0) return;
  console.error(`${failures.length} check(s) failed:\n\n${failures.join('\n\n')}`);
  process.exit(1);
}
// Time and process starts (over the script's whole process tree) of each script, keyed by script path.
const measurements = {};
function scriptTask(key, script, args = [], win32Timeout = 300000, budgeted = false) {
  return {
    key, label: script,
    run: async () => {
      const logFile = join(spawnLogs, `${key}.log`);
      const started = performance.now();
      try {
        return await run(process.execPath, [join(source, script), ...args], win32Timeout, countingEnvironment(source, logFile, process.env));
      } finally {
        measurements[script] = { ms: Math.round(performance.now() - started), spawns: await countSpawns(logFile), timeoutMs: timeoutFor(win32Timeout), budgeted };
      }
    },
  };
}
const nodeTask = (key, script, ...args) => scriptTask(key, script, args, 300000, script.startsWith('tests/'));
// A commit after a job's last reviewed candidate that no review covers fails the run only with ISSWF_COVERAGE=enforce (CI on ready pull requests and main);
// otherwise it is a warning, since the push-time guard and isswf-integrate enforce it. It only reads Git state; CI fetches the full history this reads.
function coverageTask() {
  const task = nodeTask('coverageResult', 'tools/isswf-handoff.mjs', 'coverage', '--project', source);
  return {
    ...task,
    run: async () => {
      try {
        return await task.run();
      } catch (error) {
        const warning = coverageRefusal(enforceCoverage, error);
        console.error(warning);
        return warning;
      }
    },
  };
}

async function filesUnder(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.equal(entry.isSymbolicLink(), false, `unexpected symlink: ${join(directory, entry.name)}`);
    if (entry.isDirectory()) files.push(...await filesUnder(join(directory, entry.name)));
    else if (entry.isFile()) files.push(join(directory, entry.name));
  }
  return files;
}
const unrun = await unrunTests(source);
assert.deepEqual(unrun, [], `tests run by neither check-quality nor CI (add them to a check, or exempt them with a reason in tooling/quality/unrun-tests.mjs): ${unrun.join(', ')}`);
const syntaxFiles = (await Promise.all(['tools', 'tests'].map(path => filesUnder(join(source, path)))))
  .flat().filter(path => path.endsWith('.mjs')).sort();
reportFailures((await runPool(syntaxFiles.map(path => ({ key: path, label: `--check ${path}`, run: () => run(process.execPath, ['--check', path]) })), concurrency)).failures);
const markdownFiles = (await filesUnder(join(source, '.agents'))).filter(path => path.endsWith('.md'));
let checkedLinks = 0;
for (const path of markdownFiles) {
  const text = await readFile(path, 'utf8');
  assert.equal(/[\t ]+$/mu.test(text), false, `trailing whitespace: ${path}`);
  if (basename(path) === 'SKILL.md') {
    assert.match(text, /^---\nname: [a-z0-9-]+\ndescription: .+\n(?:disable-model-invocation: (?:true|false)\n)?---\n/u, path);
    assert.equal(text.match(/^name: (.+)$/mu)?.[1], basename(dirname(path)));
  }
  for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/gu)) {
    const link = match[1];
    if (/^[a-z]+:/iu.test(link) || link.startsWith('#')) continue;
    await readFile(resolve(dirname(path), link.split('#')[0]));
    checkedLinks++;
  }
}
const revision = await run('git', ['rev-parse', 'HEAD']);
// The package check needs the committed HEAD, so it reads the revision resolved above.
async function verifyMaterializedPackage() {
  const store = await mkdtemp(join(tmpdir(), 'isswf-quality-package-'));
  try {
    await run(process.execPath, [join(source, 'tools/factory-package.mjs'), 'materialize', '--source', source, '--revision', revision, '--store', store]);
    await verifyPackage(join(store, revision), revision);
    return 'PASS';
  } finally {
    await rm(store, { recursive: true, force: true });
  }
}
const qualityModules = join(source, 'tooling/quality/node_modules');
function optionalTool(key, name, args) {
  const binary = join(qualityModules, name, 'bin', `${name}.js`);
  return {
    key, label: name,
    run: async () => {
      if (!existsSync(binary)) return `SKIPPED: ${name} is not installed; run npm ci --prefix tooling/quality --ignore-scripts`;
      await run(process.execPath, [binary, ...args]);
      return 'PASS';
    },
  };
}
const eslintTargets = (await readdir(join(source, 'tooling/quality'))).filter(name => name.endsWith('.mjs')).map(name => `tooling/quality/${name}`);

// Slowest first, so the pool's wall clock approaches the longest single script. Each test path is a quoted literal here because
// tooling/quality/unrun-tests.mjs and tests/isswf-branch-guard.mjs read this file for it.
const testTable = [
  ['releasePackageResult', 'tests/release-package.mjs', 900000],
  ['bunReleaseResult', 'tests/bun-release.mjs'],
  ['integrateRefusalsCiResult', 'tests/isswf-integrate-refusals-ci.mjs'],
  ['integrateRefusalsStateResult', 'tests/isswf-integrate-refusals-state.mjs'],
  ['integrateResult', 'tests/isswf-integrate.mjs'],
  ['integrateInitiativeResult', 'tests/isswf-integrate-initiative.mjs'],
  ['integrateRecoveryResult', 'tests/isswf-integrate-recovery.mjs'],
  ['integrateRefusalsResult', 'tests/isswf-integrate-refusals.mjs'],
  ['handoffCoverageMergesResult', 'tests/isswf-handoff-coverage-merges.mjs'],
  ['handoffCoverageResolutionsResult', 'tests/isswf-handoff-coverage-resolutions.mjs'],
  ['handoffResult', 'tests/isswf-handoff.mjs'],
  ['handoffCoverageResult', 'tests/isswf-handoff-coverage.mjs'],
  ['handoffCoverageRangesResult', 'tests/isswf-handoff-coverage-ranges.mjs'],
  ['missesResult', 'tests/isswf-misses.mjs'],
  ['ledgerResult', 'tests/isswf-ledger.mjs'],
  ['integrationGateResult', 'tests/isswf-integration-gate.mjs'],
  ['integrationGatePiResult', 'tests/isswf-integration-gate-pi.mjs'],
  ['integrationGateConfigResult', 'tests/isswf-integration-gate-config.mjs'],
  ['recordNewCompleteResult', 'tests/isswf-record-new-complete.mjs'],
  ['verifyStaleResult', 'tests/isswf-verify-stale.mjs'],
  ['verifyRecordsResult', 'tests/isswf-verify-records.mjs'],
  ['recordNewCreateResult', 'tests/isswf-record-new-create.mjs'],
  ['verifyResult', 'tests/isswf-verify.mjs'],
  ['planCommitGuardCloseResult', 'tests/isswf-plan-commit-guard-close.mjs'],
  ['planCommitGuardParityResult', 'tests/isswf-plan-commit-guard-parity.mjs'],
  ['recordNewResult', 'tests/isswf-record-new.mjs'],
  ['planCommitGuardRecordsResult', 'tests/isswf-plan-commit-guard-records.mjs'],
  ['planCommitGuardResult', 'tests/isswf-plan-commit-guard.mjs'],
  ['branchGuardResult', 'tests/isswf-branch-guard.mjs'],
  ['recordsPushGuardResult', 'tests/isswf-records-push-guard.mjs'],
  ['gitMcpResult', 'tests/git-evidence-mcp.mjs'],
  ['toolsInstallResult', 'tests/factory-tools-install.mjs'],
  ['documentationResult', 'tests/documentation.mjs'],
  ['packageMetadataResult', 'tests/package-metadata.mjs'],
  ['releaseSourceBatchResult', 'tests/release-source-batch.mjs'],
  ['statusResult', 'tests/initiative-status.mjs'],
  ['snapshotResult', 'tests/initiative-snapshot.mjs'],
  ['planEditResult', 'tests/isswf-plan-edit.mjs'],
  ['recordCheckResult', 'tests/isswf-record-check.mjs'],
  ['projectsResult', 'tests/isswf-projects.mjs'],
  ['directorResult', 'tests/isswf-director.mjs'],
  ['recordGuardResult', 'tests/isswf-record-guard.mjs'],
  ['dispatchGuardResult', 'tests/isswf-dispatch-guard.mjs'],
  ['reviewPrepareResult', 'tests/isswf-review-prepare.mjs'],
  ['commandGuardResult', 'tests/isswf-command-guard.mjs'],
  ['compactionResult', 'tests/isswf-compaction.mjs'],
  ['initiativesPiResult', 'tests/isswf-initiatives-pi.mjs'],
  ['runUsageResult', 'tests/run-usage.mjs'],
  ['pathContainmentResult', 'tests/path-containment-portability.mjs'],
  ['directorySyncResult', 'tests/directory-sync-portability.mjs'],
  ['literalPathspecsResult', 'tests/git-literal-pathspecs.mjs'],
  ['tokenReportResult', 'tests/token-report.mjs'],
  ['tokenNativeUsageResult', 'tests/token-native-usage.mjs'],
  ['tokenNativeClaudeResult', 'tests/token-native-claude.mjs'],
  ['tokenNativeClaudeTranscriptResult', 'tests/token-native-claude-transcript.mjs'],
  ['tokenNativeAutoPiResult', 'tests/token-native-auto-pi.mjs'],
  ['nextActionResult', 'tests/initiative-next-action.mjs'],
  ['gitFixtureResult', 'tests/git-fixture-helper.mjs'],
  ['gitOptionalLocksResult', 'tests/git-optional-locks.mjs'],
  ['fixtureRepositoriesResult', 'tests/fixture-repositories.mjs'],
  ['gitIdentityResult', 'tests/git-evidence.mjs'],
  ['gitContentResult', 'tests/git-content.mjs'],
  ['reviewChecksResult', 'tests/review-checks.mjs'],
  ['reviewLaunchResult', 'tests/isswf-review-launch.mjs'],
  ['piLaunchResult', 'tests/isswf-pi-launch.mjs'],
  ['planGrantBoundaryResult', 'tests/plan-grant-boundary.mjs'],
  ['planPublicationResult', 'tests/plan-publication.mjs'],
  ['reviewGuidanceResult', 'tests/review-guidance.mjs'],
  ['planResult', 'tests/initiative-plan.mjs'],
  ['dependencyPlanResult', 'tests/initiative-dependencies.mjs'],
  ['inventoryResult', 'tests/project-quality.mjs'],
  ['auditArchiveResult', 'tests/audit-archive.mjs'],
  ['intakeResult', 'tests/issue-intake.mjs'],
  ['methodologyResult', 'tests/worker-methodology.mjs'],
  ['coordinatorSplitResult', 'tests/coordinator-split.mjs'],
  ['checkoutLineEndingsResult', 'tests/checkout-line-endings.mjs'],
  ['staleStatementsResult', 'tests/stale-statements.mjs'],
  ['hostPortabilityResult', 'tests/host-portability.mjs'],
  ['skillWrapperResult', 'tests/skill-wrapper-descriptions.mjs'],
  ['hostPrerequisiteResult', 'tests/host-prerequisites.mjs'],
  ['worktreeLocationResult', 'tests/worktree-location.mjs'],
  ['unrunTestsResult', 'tests/unrun-tests.mjs'],
  ['verificationGuardResult', 'tests/isswf-verification-guard.mjs'],
  ['undispatchedResult', 'tests/isswf-undispatched.mjs'],
  ['parallelWorkersResult', 'tests/isswf-parallel-workers.mjs'],
  ['fsmonitorOrphansResult', 'tests/fsmonitor-orphans.mjs'],
  ['pathWithinResult', 'tests/path-within.mjs'],
  ['verificationCoversResult', 'tests/verification-covers.mjs'],
  ['testBudgetsResult', 'tests/check-test-budgets.mjs'],
  ['ciStateResult', 'tests/isswf-ci-state.mjs'],
  ['memoryCheckResult', 'tests/isswf-memory-check.mjs'],
  ['memoryUseResult', 'tests/isswf-memory-use.mjs'],
  ['checkBudgetsResult', 'tests/check-budgets.mjs'],
  ['coverageModeResult', 'tests/check-coverage-mode.mjs'],
  ['docsOnlyResult', 'tests/docs-only.mjs'],
  ['gitBlobsResult', 'tests/git-blobs.mjs'],];
const spawnLogs = await mkdtemp(join(tmpdir(), 'isswf-quality-spawns-'));
const tasks = [
  { key: 'package', label: 'materialize and verify the committed package', run: verifyMaterializedPackage },
  ...testTable.map(([key, script, timeout]) => scriptTask(key, script, [source], timeout, true)),
  nodeTask('docsResult', 'tooling/quality/check-docs.mjs', source),
  nodeTask('workflowFlowTest', 'tests/workflow-flow.mjs', source),
  nodeTask('workflowFlowCheck', 'tooling/maintenance/workflow-flow.mjs', '--check', '--root', source),
  nodeTask('firstSessionTest', 'tests/first-session.mjs', source),
  nodeTask('firstSessionCheck', 'tooling/maintenance/first-session.mjs', '--check', '--root', source),
  nodeTask('ciMinutesTest', 'tests/ci-minutes.mjs', source),
  coverageTask(),
  optionalTool('eslintResult', 'eslint', ['--config', 'tooling/quality/eslint.config.mjs', 'tools', 'tests', ...eslintTargets]),
  optionalTool('knipResult', 'knip', ['--config', 'tooling/quality/knip.json', '--no-progress']),
];
const { results, failures } = await runPool(tasks, concurrency);
await rm(spawnLogs, { recursive: true, force: true, maxRetries: 5 });
const budgets = JSON.parse(await readFile(join(source, BUDGET_FILE), 'utf8'));
const evaluation = evaluateScripts(measurements, budgets, { enforce: enforceBudgets });
if (evaluation.warnings.length > 0) console.error(['budget warnings:', ...evaluation.warnings].join('\n'));
reportFailures([...failures, ...evaluation.failures.map(failure => `FAILED budget ${failure}`)]);
console.log(results.get('packageMetadataResult'));
const reported = ['unrunTestsResult', 'planCommitGuardResult', 'planCommitGuardRecordsResult', 'planCommitGuardParityResult', 'planCommitGuardCloseResult', 'verificationGuardResult', 'recordsPushGuardResult', 'integrationGateResult', 'integrationGateConfigResult', 'integrationGatePiResult', 'undispatchedResult', 'parallelWorkersResult', 'ciStateResult', 'memoryCheckResult', 'memoryUseResult', 'integrateResult', 'integrateInitiativeResult', 'integrateRecoveryResult', 'integrateRefusalsResult', 'integrateRefusalsCiResult', 'integrateRefusalsStateResult', 'fsmonitorOrphansResult', 'pathWithinResult', 'verificationCoversResult', 'testBudgetsResult', 'eslintResult', 'knipResult', 'docsResult', 'documentationResult', 'releaseSourceBatchResult', 'toolsInstallResult', 'statusResult', 'snapshotResult', 'planEditResult', 'recordCheckResult', 'recordNewResult', 'recordNewCreateResult', 'recordNewCompleteResult', 'projectsResult', 'directorResult', 'recordGuardResult', 'dispatchGuardResult', 'handoffResult', 'ledgerResult', 'handoffCoverageResult', 'handoffCoverageRangesResult', 'handoffCoverageMergesResult', 'handoffCoverageResolutionsResult', 'reviewPrepareResult', 'verifyResult', 'verifyStaleResult', 'verifyRecordsResult', 'coverageResult', 'commandGuardResult', 'branchGuardResult', 'compactionResult', 'initiativesPiResult', 'runUsageResult', 'pathContainmentResult', 'directorySyncResult', 'literalPathspecsResult', 'tokenReportResult', 'tokenNativeUsageResult', 'tokenNativeClaudeResult', 'tokenNativeClaudeTranscriptResult', 'tokenNativeAutoPiResult', 'nextActionResult', 'gitFixtureResult', 'gitOptionalLocksResult', 'fixtureRepositoriesResult', 'gitIdentityResult', 'gitContentResult', 'reviewChecksResult', 'reviewLaunchResult', 'piLaunchResult', 'gitMcpResult', 'planGrantBoundaryResult', 'planPublicationResult', 'reviewGuidanceResult', 'planResult', 'dependencyPlanResult', 'inventoryResult', 'auditArchiveResult', 'intakeResult', 'methodologyResult', 'coordinatorSplitResult', 'checkoutLineEndingsResult', 'hostPortabilityResult', 'staleStatementsResult', 'skillWrapperResult', 'worktreeLocationResult', 'releasePackageResult', 'bunReleaseResult', 'checkBudgetsResult'];
console.log(JSON.stringify({
  status: 'PASS',
  ...Object.fromEntries(reported.map(key => [key, results.get(key)])),
  revision, scripts: evaluation.scripts, warnings: evaluation.warnings, syntaxFiles: syntaxFiles.length, markdownFiles: markdownFiles.length, checkedLinks,
  package: 'materialized committed HEAD and verified receipt/payload',
  hostPrerequisiteResult: results.get('hostPrerequisiteResult'),
  nativeHostDelegation: { status: 'NOT_RUN', reason: 'Required separate host-native CI check; not covered by portable quality run' },
  limits: 'ESLint and Knip run only when installed under tooling/quality; otherwise eslintResult and knipResult say SKIPPED. Providers, Python and external-service behavior are not checked. The required host-native delegation check is separate and NOT_RUN here; a BLOCKED result from that check is nonzero and is not a pass. When Bun is available, bunReleaseResult checks a real compiled artifact; otherwise that artifact check is explicitly skipped. Optional real Pi package-manager installation is reported by releasePackageResult.',
}, null, 2));
