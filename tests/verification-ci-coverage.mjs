import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every `tests/*.mjs` that the Quality workflow or `tools/check-quality.mjs` runs has a row in `.factory/verification.json`
// or a written exemption, so a test added to CI cannot stay outside the local checks unnoticed.
// A test the workflow runs directly in the `platforms` matrix needs a row for every platform of that matrix, because that is where a
// Windows or Linux failure is caught before CI. A test that only a manual `workflow_dispatch` or only `check-quality` runs (Linux
// only in CI) may be exempt instead. It reads the workflow as text and recognises a step condition only from the list below,
// so an unknown condition fails instead of being treated as "always".
const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));

const OS_PLATFORM = { 'ubuntu-latest': 'linux', 'windows-latest': 'win32' };
const TEST_RUN = /\bnode\s+tests[\\/]([\w-]+)\.mjs\b/gu;
const QUALITY_TEST = /['"]tests[\\/]([\w-]+)\.mjs['"]/gu;

/** The tests each job of a workflow runs, with the platforms and the event they run on: `{ test, platforms, dispatchOnly }`. */
function workflowTests(text) {
  const lines = text.split(/\r?\n/u);
  const found = [];
  let jobPlatforms = null;
  let step = null;
  const closeStep = () => {
    if (step !== null) {
      const condition = /^\s*(?:- )?if:\s*(.+)$/mu.exec(step.lines.join('\n'))?.[1]?.trim();
      const dispatchOnly = condition?.includes('workflow_dispatch') === true;
      let platforms = jobPlatforms;
      if (condition !== undefined && !dispatchOnly) {
        const only = /^runner\.os == '(Windows|Linux)'$/u.exec(condition)?.[1];
        assert.ok(only, `unrecognised step condition in the workflow: ${condition}`);
        platforms = [only === 'Windows' ? 'win32' : 'linux'];
      }
      for (const [, test] of step.lines.join('\n').matchAll(TEST_RUN)) found.push({ test, platforms, dispatchOnly });
    }
    step = null;
  };
  let matrix = [];
  let runsOnMatrix = false;
  let literalRunner = null;
  let inJobs = false;
  const resolvePlatforms = () => {
    const names = runsOnMatrix ? matrix : [literalRunner];
    jobPlatforms = names.map(name => {
      assert.ok(OS_PLATFORM[name], `unrecognised runner in the workflow: ${name}`);
      return OS_PLATFORM[name];
    });
  };
  for (const line of lines) {
    if (/^jobs:\s*$/u.test(line)) { inJobs = true; continue; }
    if (!inJobs) continue;
    if (/^ {2}[\w-]+:\s*$/u.test(line)) {
      closeStep();
      matrix = []; runsOnMatrix = false; literalRunner = null; jobPlatforms = null;
      continue;
    }
    const runsOn = /^ {4}runs-on:\s*(.+?)\s*$/u.exec(line)?.[1];
    if (runsOn !== undefined) { runsOnMatrix = runsOn.includes('matrix.os'); literalRunner = runsOnMatrix ? null : runsOn; }
    const os = /^ {8}os:\s*\[(.*)\]\s*$/u.exec(line)?.[1];
    if (os !== undefined) matrix = os.split(',').map(name => name.trim());
    if (/^ {6}- /u.test(line)) {
      closeStep();
      if (jobPlatforms === null) resolvePlatforms();
      step = { lines: [line] };
    } else if (step !== null) step.lines.push(line);
  }
  closeStep();
  return found;
}

/** The `tests/*.mjs` that the `check-quality` source names, which it runs on the Linux CI job only. */
const qualityTests = text => new Set([...text.matchAll(QUALITY_TEST)].map(([, name]) => name));

/**
 * Describes each test CI or `check-quality` runs that the manifest does not cover, and each exemption that is not valid.
 * `exemptions` maps a test name to its reason.
 */
function ciCoverageGaps({ workflow, quality, checks, exemptions }) {
  const rows = new Map();
  for (const check of checks) {
    const [command, script] = check.argv;
    const name = command === 'node' ? /^tests\/([\w-]+)\.mjs$/u.exec(script ?? '')?.[1] : undefined;
    if (name !== undefined) rows.set(name, check.platforms);
  }
  const matrix = new Map();
  const dispatchOnly = new Set();
  for (const { test, platforms, dispatchOnly: manual } of workflowTests(workflow)) {
    if (manual) { dispatchOnly.add(test); continue; }
    matrix.set(test, [...new Set([...(matrix.get(test) ?? []), ...platforms])]);
  }
  const everyRun = new Set([...matrix.keys(), ...dispatchOnly, ...qualityTests(quality)]);
  const gaps = [];
  for (const [test, reason] of Object.entries(exemptions)) {
    if (!String(reason ?? '').trim()) gaps.push(`${test}: the exemption needs a reason`);
    if (!everyRun.has(test)) gaps.push(`${test}: the exemption names a test that neither the workflow nor check-quality runs`);
    if (rows.has(test)) gaps.push(`${test}: the exemption names a test that has a row`);
    if (matrix.has(test)) gaps.push(`${test}: the workflow runs it on every push, so it needs a row, not an exemption`);
  }
  for (const test of [...everyRun].sort()) {
    if (rows.has(test)) {
      const missing = (matrix.get(test) ?? []).filter(platform => !rows.get(test).includes(platform));
      if (missing.length) gaps.push(`${test}: the row omits ${missing.join(', ')}, where the workflow runs it`);
    } else if (!Object.hasOwn(exemptions, test)) gaps.push(`${test}: neither a row nor an exemption`);
  }
  return gaps;
}

// Controls on fixture data: each broken case is reported by name, and a sound case is not.
const WORKFLOW = [
  'jobs:',
  '  portable:',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - run: node tools/check-quality.mjs',
  '  platforms:',
  '    runs-on: ${{ matrix.os }}',
  '    strategy:',
  '      matrix:',
  '        os: [ubuntu-latest, windows-latest]',
  '    steps:',
  '      - name: both',
  '        run: node tests/both.mjs .',
  '      - name: windows lint only',
  "        if: runner.os == 'Windows'",
  '        run: node tests\\win-only.mjs .',
  '      - name: manual',
  "        if: github.event_name == 'workflow_dispatch'",
  '        run: node tests/manual.mjs .',
  '',
].join('\r\n');
const QUALITY = "const t = [['a', 'tests/quality-only.mjs'], ['b', 'tests/both.mjs']];";
const row = (name, platforms) => ({ id: name, argv: ['node', `tests/${name}.mjs`, '.'], platforms });
const sound = {
  workflow: WORKFLOW,
  quality: QUALITY,
  checks: [row('both', ['linux', 'win32']), row('win-only', ['win32'])],
  exemptions: { manual: 'builds a package', 'quality-only': 'check-quality runs it on Linux only' },
};
const gapsWith = change => ciCoverageGaps({ ...sound, ...change });

assert.deepEqual(workflowTests(WORKFLOW), [
  { test: 'both', platforms: ['linux', 'win32'], dispatchOnly: false },
  { test: 'win-only', platforms: ['win32'], dispatchOnly: false },
  { test: 'manual', platforms: ['linux', 'win32'], dispatchOnly: true },
], 'the workflow reader gives each test its platforms and event, across CRLF lines and a backslash path');
assert.deepEqual([...qualityTests(QUALITY)].sort(), ['both', 'quality-only']);
assert.deepEqual(ciCoverageGaps(sound), [], 'a covered, exempt and justified set has no gap');
assert.deepEqual(gapsWith({ checks: [row('win-only', ['win32'])] }), ['both: neither a row nor an exemption'], 'a matrix test without a row');
assert.deepEqual(gapsWith({ exemptions: { manual: 'builds a package' } }), ['quality-only: neither a row nor an exemption'], 'a check-quality test without a row or exemption');
assert.deepEqual(gapsWith({ exemptions: { ...sound.exemptions, manual: '  ' } }), ['manual: the exemption needs a reason']);
assert.deepEqual(gapsWith({ exemptions: { ...sound.exemptions, ghost: 'nothing runs it' } }), ['ghost: the exemption names a test that neither the workflow nor check-quality runs']);
assert.deepEqual(gapsWith({ checks: [...sound.checks, row('manual', ['linux'])] }), ['manual: the exemption names a test that has a row']);
assert.deepEqual(gapsWith({ exemptions: { ...sound.exemptions, both: 'skipped' }, checks: [row('win-only', ['win32'])] }), ['both: the workflow runs it on every push, so it needs a row, not an exemption']);
assert.deepEqual(gapsWith({ checks: [row('both', ['linux']), row('win-only', ['win32'])] }), ['both: the row omits win32, where the workflow runs it'], 'a row that omits a platform of the matrix');
assert.throws(() => workflowTests(WORKFLOW.replace("runner.os == 'Windows'", 'github.ref == main')), /unrecognised step condition/u);

// The reader accepts the shapes the workflow uses today and fails, naming the line, on any other that could change the inventory or the platforms.
const workflowWith = ({ runsOn = 'ubuntu-latest', matrix = ['        os: [ubuntu-latest, windows-latest]'], jobIf = [], steps }) => [
  'jobs:', '  platforms:', ...jobIf, `    runs-on: ${runsOn}`, ...(matrix ? ['    strategy:', '      matrix:', ...matrix] : []), '    steps:', ...steps, '',
].join('\n');
const stepRun = command => ['      - name: step', `        run: ${command}`];
const testsOf = workflow => workflowTests(workflow).map(({ test, platforms, dispatchOnly }) => `${test}:${platforms.join('+')}${dispatchOnly ? ':manual' : ''}`);
for (const command of ['node "./tests/quoted.mjs" .', "node './tests\\quoted.mjs' .", 'node ./tests/quoted.mjs .']) {
  assert.deepEqual(testsOf(workflowWith({ steps: stepRun(command) })), ['quoted:linux+win32'], `a quoted or ./ path is a run of the test: ${command}`);
}
assert.deepEqual(testsOf(workflowWith({ steps: ['      # - run: node tests/commented.mjs .', '      - name: step', '        # run: node tests/commented.mjs .', '        run: node tests/real.mjs .'] })), ['real:linux+win32'], 'a comment line runs nothing');
for (const command of ['echo "node tests/echoed.mjs ."', 'node tests/a.mjs . && node tests/b.mjs .', 'node tests/a.mjs . # note']) {
  assert.throws(() => workflowTests(workflowWith({ steps: stepRun(command) })), /line 9: .*tests/u, `a form that is not a plain node run fails, naming the line: ${command}`);
}
assert.throws(() => workflowTests(workflowWith({ steps: ['      - name: step', '        run: |', '          node tests/block.mjs .'] })), /line 10: .*node tests\/block\.mjs/u, 'a test inside a run block fails, naming the line');
assert.throws(() => workflowTests(workflowWith({ steps: ['      - name: node tests/named.mjs', '        run: echo hi'] })), /line 8: .*tests\/named\.mjs/u, 'a test named outside a run line fails');
assert.throws(() => workflowTests(workflowWith({ runsOn: '${{ matrix.os }}', matrix: ['        os:', '          - ubuntu-latest', '          - windows-latest'], steps: stepRun('node tests/a.mjs .') })), /line 6: .*os/u, 'a matrix os written as a block list fails');
assert.throws(() => workflowTests(workflowWith({ runsOn: '${{ matrix.os }}', matrix: ['        node: [24]'], steps: stepRun('node tests/a.mjs .') })), /matrix/u, 'a matrix without an os entry fails');
assert.throws(() => workflowTests(workflowWith({ runsOn: '${{ matrix.os }}', matrix: ['        os: [ubuntu-latest]', '        include:'], steps: stepRun('node tests/a.mjs .') })), /line 7: .*include/u, 'a matrix include fails');
for (const condition of ["github.event_name != 'workflow_dispatch'", "github.event_name == 'workflow_dispatch' || github.event_name == 'push'", "runner.os == 'Windows' && github.ref == 'x'", "runner.os != 'Windows'"]) {
  assert.throws(() => workflowTests(workflowWith({ steps: ['      - name: step', `        if: ${condition}`, '        run: node tests/a.mjs .'] })), /line 9: unrecognised step condition/u, `an inexact condition fails: ${condition}`);
}
assert.deepEqual(testsOf(workflowWith({ steps: ['      - name: lint', "        if: github.ref == 'x'", '        run: npm ci'] })), [], 'a condition of a step that runs no test is not read');
assert.deepEqual(testsOf(workflowWith({ steps: ['      - name: step', "        if: github.event_name == 'workflow_dispatch'", '        run: node tests/a.mjs .'] })), ['a:linux+win32:manual']);
assert.deepEqual(testsOf(workflowWith({ runsOn: 'ubuntu-latest', matrix: null, steps: ['      - name: step', "        if: runner.os == 'Windows'", '        run: node tests/a.mjs .'] })), ['a:'], 'a runner condition intersects the job platforms: a Windows-only step in a Linux job runs nowhere');
assert.deepEqual(testsOf(workflowWith({ steps: ['      - name: step', "        if: runner.os == 'Linux'", '        run: node tests/a.mjs .'] })), ['a:linux']);
assert.throws(() => workflowTests(workflowWith({ jobIf: ["    if: github.event_name == 'workflow_dispatch'"], steps: stepRun('node tests/a.mjs .') })), /line 3: .*job condition/u, 'a job condition that can change where a test runs fails');
assert.deepEqual(testsOf(workflowWith({ jobIf: ["    if: needs.classify.outputs.docs_only != 'true'"], steps: stepRun('node tests/a.mjs .') })), ['a:linux+win32']);

const qualityWith = (...lines) => ['const testTable = [', ...lines, '];', 'const tasks = [', "  nodeTask('direct', 'tests/direct.mjs', source),", '];'].join('\n');
assert.deepEqual([...qualityTests(qualityWith("  ['a', 'tests/a.mjs'],"))].sort(), ['a', 'direct'], 'a test counts from a table entry and from a nodeTask call');
assert.deepEqual([...qualityTests(qualityWith("  // ['b', 'tests/commented.mjs'],", "  ['a', 'tests/a.mjs'],"))].sort(), ['a', 'direct'], 'a commented entry is not a run');
assert.deepEqual([...qualityTests(`${qualityWith("  ['a', 'tests/a.mjs'],")}\n// nodeTask('c', 'tests/commented.mjs')\nconst note = "['s', 'tests/stringy.mjs']";\nconst reported = ['tests/listed.mjs'];`)].sort(), ['a', 'direct'], 'a comment or another string is not a run');
assert.throws(() => qualityTests(qualityWith("  ['a', 'tests/a.mjs'],", "  ['b',", "    'tests/split.mjs'],")), /line 3: .*testTable/u, 'a table entry in an unknown shape fails, naming the line');
assert.throws(() => qualityTests('const tasks = [];'), /testTable/u, 'a source without the table fails');

// The repository: the real workflow, check-quality and manifest, with the exemptions below.
// Tests with no row, each named so that a new test is never exempt by accident.
const MANUAL_ONLY = 'runs only in a manually dispatched workflow, where it builds and installs real packages or hosts';
const QUALITY_ONLY = 'runs only in check-quality, which CI runs on Linux; Windows gets no CI run of it and no local row';
const EXEMPT = {
  'platform-package': MANUAL_ONLY,
  'host-discovery': MANUAL_ONLY,
  'source-host-isolation': MANUAL_ONLY,
  'audit-archive': QUALITY_ONLY,
  'bun-release': QUALITY_ONLY,
  'check-budgets': QUALITY_ONLY,
  'check-coverage-mode': QUALITY_ONLY,
  'check-quality-tools': QUALITY_ONLY,
  'check-test-budgets': QUALITY_ONLY,
  'ci-minutes': QUALITY_ONLY,
  'directory-sync-portability': QUALITY_ONLY,
  'documentation': QUALITY_ONLY,
  'git-blobs': QUALITY_ONLY,
  'git-literal-pathspecs': QUALITY_ONLY,
  'initiative-next-action': QUALITY_ONLY,
  'issue-intake': QUALITY_ONLY,
  'isswf-branch-guard': QUALITY_ONLY,
  'isswf-integrate': QUALITY_ONLY,
  'isswf-integrate-recovery': QUALITY_ONLY,
  'isswf-integrate-refusals': QUALITY_ONLY,
  'isswf-integrate-refusals-ci': QUALITY_ONLY,
  'isswf-integrate-refusals-state': QUALITY_ONLY,
  'isswf-plan-commit-guard': QUALITY_ONLY,
  'isswf-plan-commit-guard-close': QUALITY_ONLY,
  'isswf-plan-commit-guard-records': QUALITY_ONLY,
  'isswf-plan-edit': QUALITY_ONLY,
  'isswf-record-guard': QUALITY_ONLY,
  'isswf-record-new': QUALITY_ONLY,
  'isswf-record-new-create': QUALITY_ONLY,
  'isswf-records-push-guard': QUALITY_ONLY,
  'isswf-worktree': QUALITY_ONLY,
  'package-metadata': QUALITY_ONLY,
  'path-containment-portability': QUALITY_ONLY,
  'project-quality': QUALITY_ONLY,
  'release-source-batch': QUALITY_ONLY,
  'review-guidance': QUALITY_ONLY,
  'token-native-auto-pi': QUALITY_ONLY,
  'token-native-usage': QUALITY_ONLY,
  'token-report': QUALITY_ONLY,
  'unrun-tests': QUALITY_ONLY,
  'worker-methodology': QUALITY_ONLY,
  'workflow-flow': QUALITY_ONLY,
  'worktree-location': QUALITY_ONLY,
};
const read = path => readFileSync(join(source, path), 'utf8');
const { checks } = JSON.parse(read('.factory/verification.json'));
const gaps = ciCoverageGaps({ workflow: read('.github/workflows/quality.yml'), quality: read('tools/check-quality.mjs'), checks, exemptions: EXEMPT });
assert.deepEqual(gaps, [], `tests that CI or check-quality runs without a verification row or exemption:\n${gaps.join('\n')}`);
console.log('verification-ci-coverage: PASS');
