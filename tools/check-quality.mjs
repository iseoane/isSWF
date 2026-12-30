import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, promisify } from 'node:util';
import { verifyPackage } from './factory-package.mjs';
import { unrunTests } from '../tooling/quality/unrun-tests.mjs';
import { coverageEnforced, coverageRefusal } from '../tooling/quality/coverage-mode.mjs';
import { NOT_RUN_TOOLS, missingToolMessage, toolsSeparate } from '../tooling/quality/quality-tools.mjs';
import {
  BUDGET_FILE,
  budgetsEnforced,
  cleanRow,
  countingEnvironment,
  countSpawns,
  evaluateScripts,
  finishedRows,
  poolConcurrency,
  removeRunFolder,
  runInTemporaryFolder,
  runPool,
  temporaryEnvironment,
} from '../tooling/quality/test-budgets.mjs';

const execFileAsync = promisify(execFile);
const source = resolve(process.argv[2] || dirname(dirname(fileURLToPath(import.meta.url))));
const SUMMARY_LIMIT = 400;
let concurrency;
let enforceBudgets;
let enforceCoverage;
let separateTools;
try {
  concurrency = poolConcurrency(process.env);
  enforceBudgets = budgetsEnforced(process.env);
  enforceCoverage = coverageEnforced(process.env);
  separateTools = toolsSeparate(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

// Inside a run of `isswf-verify` that gives its counts, the checks that it finished before this one. The names belong to that run,
// so the scripts started here do not get them.
const rows = await finishedRows(source, process.env.ISSWF_VERIFY_COUNTS);
delete process.env.ISSWF_VERIFY_COUNTS;
delete process.env.ISSWF_VERIFY_PRELOAD;
const fromRows = [];

const timeoutFor = (win32Timeout) => (process.platform === 'win32' ? win32Timeout : 60000);
async function run(binary, args, win32Timeout = 900000, env = {}) {
  try {
    const { stdout } = await execFileAsync(binary, args, {
      cwd: source,
      encoding: 'utf8',
      timeout: timeoutFor(win32Timeout),
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', ...env },
    });
    return stdout.trim();
  } catch (error) {
    const reason =
      error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
        ? 'output exceeded the 4 MiB buffer\n'
        : error.killed
          ? `timed out (signal ${error.signal})\n`
          : '';
    throw new Error(
      `${binary} ${args.join(' ')}\n${reason}${error.message}\n${error.stderr ?? ''}\n${error.stdout ?? ''}`,
      { cause: error },
    );
  }
}
const summarize = (text) =>
  text.length > SUMMARY_LIMIT
    ? `${text.slice(0, SUMMARY_LIMIT)}... (${text.length - SUMMARY_LIMIT} more characters)`
    : text;

function reportFailures(failures) {
  if (failures.length === 0) return;
  console.error(`${failures.length} check(s) failed:\n\n${failures.join('\n\n')}`);
  process.exit(1);
}
// Time and process starts (over the script's whole process tree) of each script, keyed by script path.
const measurements = {};
// Holds the spawn logs and each script's temporary folder; their names are numbers to keep the paths short.
let runFolder;
let temporaryFolders = 0;
function scriptTask(key, script, args = [], win32Timeout = 900000, budgeted = false) {
  return {
    key,
    label: script,
    run: async () => {
      // A row of the surrounding run that ran the same command on the same files and passed is not repeated.
      const row = isDeepStrictEqual(args, [source]) ? cleanRow(script, rows) : undefined;
      if (row) {
        measurements[script] = { ...row, budgeted };
        fromRows.push(script);
        return 'PASS in its own check of this isswf-verify run';
      }
      const logFile = join(runFolder, `${key}.log`);
      const folder = join(runFolder, String(++temporaryFolders));
      const started = performance.now();
      try {
        return await runInTemporaryFolder(folder, script, (temporary) =>
          run(process.execPath, [join(source, script), ...args], win32Timeout, {
            ...countingEnvironment(source, logFile, process.env),
            ...temporary,
            // npm turns on Node's compile cache, which writes `node-compile-cache` in the temporary folder.
            NODE_DISABLE_COMPILE_CACHE: '1',
          }),
        );
      } finally {
        measurements[script] = {
          ms: Math.round(performance.now() - started),
          spawns: await countSpawns(logFile),
          timeoutMs: timeoutFor(win32Timeout),
          budgeted,
        };
      }
    },
  };
}
const nodeTask = (key, script, ...args) => scriptTask(key, script, args, 900000, script.startsWith('tests/'));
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
    if (entry.isDirectory()) files.push(...(await filesUnder(join(directory, entry.name))));
    else if (entry.isFile()) files.push(join(directory, entry.name));
  }
  return files;
}
const unrun = await unrunTests(source);
assert.deepEqual(
  unrun,
  [],
  `tests run by neither check-quality nor CI (add them to a check, or exempt them with a reason in tooling/quality/unrun-tests.mjs): ${unrun.join(', ')}`,
);
const syntaxFiles = (await Promise.all(['tools', 'tests'].map((path) => filesUnder(join(source, path)))))
  .flat()
  .filter((path) => path.endsWith('.mjs'))
  .sort();
reportFailures(
  (
    await runPool(
      syntaxFiles.map((path) => ({
        key: path,
        label: `--check ${path}`,
        run: () => run(process.execPath, ['--check', path]),
      })),
      concurrency,
      summarize,
    )
  ).failures,
);
const markdownFiles = (await filesUnder(join(source, '.agents'))).filter((path) => path.endsWith('.md'));
let checkedLinks = 0;
for (const path of markdownFiles) {
  const text = await readFile(path, 'utf8');
  assert.equal(/[\t ]+$/mu.test(text), false, `trailing whitespace: ${path}`);
  if (basename(path) === 'SKILL.md') {
    assert.match(
      text,
      /^---\nname: [a-z0-9-]+\ndescription: .+\n(?:disable-model-invocation: (?:true|false)\n)?---\n/u,
      path,
    );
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
    await run(process.execPath, [
      join(source, 'tools/factory-package.mjs'),
      'materialize',
      '--source',
      source,
      '--revision',
      revision,
      '--store',
      store,
    ]);
    await verifyPackage(join(store, revision), revision);
    return 'PASS';
  } finally {
    await rm(store, { recursive: true, force: true });
  }
}
const qualityModules = join(source, 'tooling/quality/node_modules');
// A locked tool that was never installed fails the run, naming the exact install command; CI's portable job sets
// ISSWF_QUALITY_TOOLS=separate and runs the tools in its own steps, so those runs report them NOT RUN instead of owning them.
function lockedTool(key, name, args, binary = join(qualityModules, name, 'bin', `${name}.js`)) {
  return {
    key,
    label: name,
    run: async () => {
      if (!existsSync(binary)) throw new Error(missingToolMessage(name));
      // Knip leaves a `jiti` cache in the temporary folder, so these tools write in the folder of the run.
      await run(process.execPath, [binary, ...args], 900000, temporaryEnvironment(runFolder));
      return 'PASS';
    },
  };
}
// A separate-mode run does not own the locked tools; the report names the omission instead of dropping the keys, so its PASS
// cannot be read as if oxfmt, oxlint and Knip had run.
const notRunTool = (key, name) => ({ key, label: name, run: async () => NOT_RUN_TOOLS });

// Slowest first, so the pool's wall clock approaches the longest single script. Each test path is a quoted literal here because
// tooling/quality/unrun-tests.mjs and tests/isswf-branch-guard.mjs read this file for it.
const testTable = [
  ['releasePackageResult', 'tests/release-package.mjs'],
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
  ['recordNewReviewResult', 'tests/isswf-record-new-review.mjs'],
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
  ['bunReleaseLegacyResult', 'tests/bun-release-legacy.mjs'],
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
  ['directorMailboxResult', 'tests/isswf-director-mailbox.mjs'],
  ['recordGuardResult', 'tests/isswf-record-guard.mjs'],
  ['dispatchGuardResult', 'tests/isswf-dispatch-guard.mjs'],
  ['flowResult', 'tests/isswf-flow.mjs'],
  ['personPathsResult', 'tests/isswf-person-paths.mjs'],
  ['visualSurfacesResult', 'tests/isswf-visual-surfaces.mjs'],
  ['gateTamperResult', 'tests/isswf-gate-tamper.mjs'],
  ['riskFloorResult', 'tests/isswf-risk-floor.mjs'],
  ['reviewPrepareResult', 'tests/isswf-review-prepare.mjs'],
  ['reviewPrepareReplayResult', 'tests/isswf-review-prepare-replay.mjs'],
  ['commandGuardResult', 'tests/isswf-command-guard.mjs'],
  ['commandGuardPropertiesResult', 'tests/isswf-command-guard-properties.mjs'],
  ['compactionResult', 'tests/isswf-compaction.mjs'],
  ['initiativesPiResult', 'tests/isswf-initiatives-pi.mjs'],
  ['runUsageResult', 'tests/run-usage.mjs'],
  ['pathContainmentResult', 'tests/path-containment-portability.mjs'],
  ['directorySyncResult', 'tests/directory-sync-portability.mjs'],
  ['literalPathspecsResult', 'tests/git-literal-pathspecs.mjs'],
  ['tokenReportResult', 'tests/token-report.mjs'],
  ['tokenNativeUsageResult', 'tests/token-native-usage.mjs'],
  ['tokenNativeAutoPiResult', 'tests/token-native-auto-pi.mjs'],
  ['nextActionResult', 'tests/initiative-next-action.mjs'],
  ['gitFixtureResult', 'tests/git-fixture-helper.mjs'],
  ['gitOptionalLocksResult', 'tests/git-optional-locks.mjs'],
  ['fixtureRepositoriesResult', 'tests/fixture-repositories.mjs'],
  ['gitIdentityResult', 'tests/git-evidence.mjs'],
  ['gitContentResult', 'tests/git-content.mjs'],
  ['reviewChecksResult', 'tests/review-checks.mjs'],
  ['planGrantBoundaryResult', 'tests/plan-grant-boundary.mjs'],
  ['planPublicationResult', 'tests/plan-publication.mjs'],
  ['reviewGuidanceResult', 'tests/review-guidance.mjs'],
  ['planResult', 'tests/initiative-plan.mjs'],
  ['dependencyPlanResult', 'tests/initiative-dependencies.mjs'],
  ['inventoryResult', 'tests/project-quality.mjs'],
  ['dogfoodResult', 'tests/isswf-dogfood.mjs'],
  ['intakeResult', 'tests/issue-intake.mjs'],
  ['methodologyResult', 'tests/worker-methodology.mjs'],
  ['skillRulesResult', 'tests/skill-rules.mjs'],
  ['checkoutLineEndingsResult', 'tests/checkout-line-endings.mjs'],
  ['checkIdentitiesResult', 'tests/check-identities.mjs'],
  ['staleStatementsResult', 'tests/stale-statements.mjs'],
  ['factoryRootInvocationsResult', 'tests/factory-root-invocations.mjs'],
  ['hostPortabilityResult', 'tests/host-portability.mjs'],
  ['skillWrapperResult', 'tests/skill-wrapper-descriptions.mjs'],
  ['worktreeLocationResult', 'tests/worktree-location.mjs'],
  ['unrunTestsResult', 'tests/unrun-tests.mjs'],
  ['verificationGuardResult', 'tests/isswf-verification-guard.mjs'],
  ['undispatchedResult', 'tests/isswf-undispatched.mjs'],
  ['traceReadsResult', 'tests/isswf-trace-reads.mjs'],
  ['runWasteResult', 'tests/isswf-run-waste.mjs'],
  ['initiativeRetrospectiveResult', 'tests/initiative-retrospective.mjs'],
  ['recordTemplatesResult', 'tests/isswf-record-templates.mjs'],
  ['fsmonitorOrphansResult', 'tests/fsmonitor-orphans.mjs'],
  ['pathWithinResult', 'tests/path-within.mjs'],
  ['verificationCoversResult', 'tests/verification-covers.mjs'],
  ['verificationCiCoverageResult', 'tests/verification-ci-coverage.mjs'],
  ['testBudgetsResult', 'tests/check-test-budgets.mjs'],
  ['ciStateResult', 'tests/isswf-ci-state.mjs'],
  ['waitResult', 'tests/isswf-wait.mjs'],
  ['tempCleanResult', 'tests/isswf-temp-clean.mjs'],
  ['memoryCheckResult', 'tests/isswf-memory-check.mjs'],
  ['codegraphRefreshResult', 'tests/isswf-codegraph-refresh.mjs'],
  ['memoryUseResult', 'tests/isswf-memory-use.mjs'],
  ['checkBudgetsResult', 'tests/check-budgets.mjs'],
  ['coverageModeResult', 'tests/check-coverage-mode.mjs'],
  ['qualityToolsResult', 'tests/check-quality-tools.mjs'],
  ['worktreePrepareResult', 'tests/isswf-worktree.mjs'],
  ['docsOnlyResult', 'tests/docs-only.mjs'],
  ['auditDependenciesResult', 'tests/audit-dependencies.mjs'],
  ['gitBlobsResult', 'tests/git-blobs.mjs'],
  ['foreignProjectsResult', 'tests/isswf-foreign-projects.mjs'],
];
runFolder = await mkdtemp(join(tmpdir(), 'isswf-quality-'));
const tasks = [
  { key: 'package', label: 'materialize and verify the committed package', run: verifyMaterializedPackage },
  ...testTable.map(([key, script]) => nodeTask(key, script, source)),
  nodeTask('docsResult', 'tooling/quality/check-docs.mjs', source),
  nodeTask('workflowFlowTest', 'tests/workflow-flow.mjs', source),
  nodeTask('workflowFlowCheck', 'tooling/maintenance/workflow-flow.mjs', '--check', '--root', source),
  nodeTask('firstSessionTest', 'tests/first-session.mjs', source),
  nodeTask('firstSessionCheck', 'tooling/maintenance/first-session.mjs', '--check', '--root', source),
  nodeTask('ciMinutesTest', 'tests/ci-minutes.mjs', source),
  coverageTask(),
  ...(separateTools
    ? [notRunTool('oxfmtResult', 'oxfmt'), notRunTool('oxlintResult', 'oxlint'), notRunTool('knipResult', 'knip')]
    : [
        lockedTool(
          'oxfmtResult',
          'oxfmt',
          ['--check', '**/*.{mjs,js,ts,tsx,json}'],
          join(qualityModules, 'oxfmt', 'bin', 'oxfmt'),
        ),
        lockedTool(
          'oxlintResult',
          'oxlint',
          ['--config', 'tooling/quality/oxlint.config.json', 'tools', 'tests', 'tooling/quality'],
          join(qualityModules, 'oxlint', 'bin', 'oxlint'),
        ),
        lockedTool('knipResult', 'knip', ['--config', 'tooling/quality/knip.json', '--no-progress']),
      ]),
];
const { results, failures } = await runPool(tasks, concurrency, summarize);
await removeRunFolder(runFolder).catch((error) => failures.push(`FAILED removal of ${runFolder}\n${error.message}`));
const budgets = JSON.parse(await readFile(join(source, BUDGET_FILE), 'utf8'));
const evaluation = evaluateScripts(measurements, budgets, { enforce: enforceBudgets });
if (evaluation.warnings.length > 0) console.error(['budget warnings:', ...evaluation.warnings].join('\n'));
reportFailures([...failures, ...evaluation.failures.map((failure) => `FAILED budget ${failure}`)]);
console.log(results.get('packageMetadataResult'));
const reported = [
  'unrunTestsResult',
  'planCommitGuardResult',
  'planCommitGuardRecordsResult',
  'planCommitGuardParityResult',
  'planCommitGuardCloseResult',
  'verificationGuardResult',
  'recordsPushGuardResult',
  'integrationGateResult',
  'integrationGateConfigResult',
  'integrationGatePiResult',
  'undispatchedResult',
  'ciStateResult',
  'waitResult',
  'tempCleanResult',
  'memoryCheckResult',
  'memoryUseResult',
  'integrateResult',
  'integrateInitiativeResult',
  'integrateRecoveryResult',
  'integrateRefusalsResult',
  'integrateRefusalsCiResult',
  'integrateRefusalsStateResult',
  'fsmonitorOrphansResult',
  'pathWithinResult',
  'verificationCoversResult',
  'verificationCiCoverageResult',
  'testBudgetsResult',
  'oxfmtResult',
  'oxlintResult',
  'knipResult',
  'docsResult',
  'documentationResult',
  'releaseSourceBatchResult',
  'toolsInstallResult',
  'statusResult',
  'snapshotResult',
  'planEditResult',
  'recordCheckResult',
  'recordNewResult',
  'recordNewCreateResult',
  'recordNewCompleteResult',
  'recordNewReviewResult',
  'projectsResult',
  'directorResult',
  'directorMailboxResult',
  'recordGuardResult',
  'dispatchGuardResult',
  'flowResult',
  'personPathsResult',
  'visualSurfacesResult',
  'gateTamperResult',
  'riskFloorResult',
  'handoffResult',
  'ledgerResult',
  'handoffCoverageResult',
  'handoffCoverageRangesResult',
  'handoffCoverageMergesResult',
  'handoffCoverageResolutionsResult',
  'reviewPrepareResult',
  'reviewPrepareReplayResult',
  'verifyResult',
  'verifyStaleResult',
  'verifyRecordsResult',
  'coverageResult',
  'commandGuardResult',
  'branchGuardResult',
  'compactionResult',
  'initiativesPiResult',
  'runUsageResult',
  'pathContainmentResult',
  'directorySyncResult',
  'literalPathspecsResult',
  'tokenReportResult',
  'tokenNativeUsageResult',
  'tokenNativeAutoPiResult',
  'nextActionResult',
  'gitFixtureResult',
  'gitOptionalLocksResult',
  'fixtureRepositoriesResult',
  'gitIdentityResult',
  'gitContentResult',
  'reviewChecksResult',
  'gitMcpResult',
  'planGrantBoundaryResult',
  'planPublicationResult',
  'reviewGuidanceResult',
  'planResult',
  'dependencyPlanResult',
  'inventoryResult',
  'dogfoodResult',
  'auditArchiveResult',
  'intakeResult',
  'methodologyResult',
  'coordinatorSplitResult',
  'directorSplitResult',
  'checkoutLineEndingsResult',
  'checkIdentitiesResult',
  'hostPortabilityResult',
  'staleStatementsResult',
  'factoryRootInvocationsResult',
  'skillWrapperResult',
  'worktreeLocationResult',
  'releasePackageResult',
  'bunReleaseResult',
  'bunReleaseLegacyResult',
  'checkBudgetsResult',
];
console.log(
  JSON.stringify(
    {
      status: 'PASS',
      ...Object.fromEntries(reported.map((key) => [key, results.get(key)])),
      revision,
      ...(rows === undefined ? {} : { fromRows: fromRows.sort() }),
      scripts: evaluation.scripts,
      warnings: evaluation.warnings,
      syntaxFiles: syntaxFiles.length,
      markdownFiles: markdownFiles.length,
      checkedLinks,
      package: 'materialized committed HEAD and verified receipt/payload',
      limits:
        'oxfmt, oxlint and Knip fail the run when they are not installed under tooling/quality, naming `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund`; CI sets ISSWF_QUALITY_TOOLS=separate and runs them in dedicated steps, so such a run reports them NOT RUN. Providers, Python and external-service behavior are not checked. When Bun is available, bunReleaseResult checks a real compiled artifact and bunReleaseLegacyResult migrates a project from a Node release to one; otherwise both artifact checks are explicitly skipped. Optional real Pi package-manager installation is reported by releasePackageResult.',
    },
    null,
    2,
  ),
);
