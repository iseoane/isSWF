import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every `tests/*.mjs`, and the Claude Code hook test (`claude plugin test`), that the Quality workflow or `tools/check-quality.mjs` runs has a row in `.factory/verification.json`
// or a written exemption, so a test added to CI cannot stay outside the local checks unnoticed.
// A test the workflow runs directly in a platform matrix job (`platforms`, `platforms-dispatch` or `platforms-review`) needs a row for every platform of that matrix, because that is where a
// Windows or Linux failure is caught before CI. A test that only a manual `workflow_dispatch` or only `check-quality` runs (Linux
// only in CI) may be exempt instead.
// A test whose row declares win32 runs on Windows in a push or pull request job, or `WINDOWS_EXEMPT` gives the reason.
// Only direct runs are read: a test that another test runs (`platform-package` runs `host-portability` and `worktree-location`) is
// not, so an exemption reason names such a route by hand.
// The readers are line readers, not YAML or JavaScript parsers. They accept the shapes the two files use today and fail, naming the line,
// on any other shape that could change which tests run or where: a line naming a test path that is not a plain `run: node tests/<name>.mjs`
// step, a matrix without an inline `os` list, a job or step condition other than the ones listed, a `testTable` entry in another form.
const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));

const OS_PLATFORM = { 'ubuntu-latest': 'linux', 'windows-latest': 'win32' };
const RUNNER_PLATFORM = { Linux: 'linux', Windows: 'win32' };
const TEST_PATH = /(?<![\w-])tests[\\/][\w-]+\.mjs\b/u;
const TEST_RUN = /^node\s+(["']?)(?:\.[\\/])?tests[\\/]([\w-]+)\.mjs\1(?:\s+[\w./-]+)*$/u;
// The Claude Code hook test is not a `tests/*.mjs` file; its step and its row are read under this name.
const HOST_TEST = 'claude-plugin-test';
const HOST_PATH = /cli-wrapper\.cjs\s+plugin\s+test\b/u;
const HOST_RUN = 'node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .';
const JOB_CONDITION = "needs.classify.outputs.docs_only != 'true'";
const MANUAL_CONDITION = "github.event_name == 'workflow_dispatch'";
// A test step that runs after an earlier step failed runs wherever its job does.
const AFTER_FAILURE_CONDITION = '${{ !cancelled() }}';

/** The tests each job of a workflow runs, with the platforms and the event they run on: `{ test, platforms, dispatchOnly }`. */
function workflowTests(text) {
  const found = [];
  const fail = (no, message) => assert.fail(`workflow line ${no}: ${message}`);
  let inJobs = false;
  let job = null;
  let step = null;
  const jobPlatforms = (no) => {
    if (job.condition !== undefined && job.condition.value !== JOB_CONDITION)
      fail(job.condition.no, `unrecognised job condition: ${job.condition.value}`);
    const onMatrix = job.runsOn?.includes('matrix') === true;
    if (onMatrix && job.runsOn !== '${{ matrix.os }}') fail(no, `unrecognised runner: ${job.runsOn}`);
    if (onMatrix && job.os === null) fail(no, 'the job runs on the matrix but no inline `os: [...]` list was read');
    return (onMatrix ? job.os : [job.runsOn]).map(
      (name) => OS_PLATFORM[name] ?? fail(no, `unrecognised runner: ${name}`),
    );
  };
  const closeStep = () => {
    const mentions = step?.lines.filter(({ text: line }) => TEST_PATH.test(line) || HOST_PATH.test(line)) ?? [];
    if (mentions.length === 0) {
      step = null;
      return;
    }
    let name;
    for (const { no, text: line } of mentions) {
      name =
        step.run?.no === no
          ? (TEST_RUN.exec(step.run.value)?.[2] ?? (step.run.value === HOST_RUN ? HOST_TEST : undefined))
          : undefined;
      if (name === undefined || mentions.length > 1)
        fail(
          no,
          `a test path that is not a plain \`run: node tests/<name>.mjs\` step or the \`claude plugin test\` run: ${line.trim()}`,
        );
    }
    const condition = step.condition?.value === AFTER_FAILURE_CONDITION ? undefined : step.condition?.value;
    let platforms = jobPlatforms(mentions[0].no);
    const dispatchOnly = condition === MANUAL_CONDITION;
    if (condition !== undefined && !dispatchOnly) {
      const runner = /^runner\.os == '(Windows|Linux)'$/u.exec(condition)?.[1];
      if (runner === undefined) fail(step.condition.no, `unrecognised step condition: ${condition}`);
      platforms = platforms.filter((platform) => platform === RUNNER_PLATFORM[runner]);
    }
    found.push({ test: name, platforms, dispatchOnly });
    step = null;
  };
  text.split(/\r?\n/u).forEach((line, index) => {
    const no = index + 1;
    if (/^\s*#/u.test(line)) return;
    if (/^jobs:\s*$/u.test(line)) {
      inJobs = true;
      return;
    }
    if (!inJobs) return;
    if (/^ {2}[\w-]+:\s*$/u.test(line)) {
      closeStep();
      job = { runsOn: undefined, os: null, condition: undefined };
      return;
    }
    if (job === null) return;
    if (/^ {6}- /u.test(line)) {
      closeStep();
      step = { lines: [], run: undefined, condition: undefined };
    }
    if (step !== null) {
      step.lines.push({ no, text: line });
      const key = /^ {6}- ([\w-]+):\s*(.*?)\s*$/u.exec(line) ?? /^ {8}([\w-]+):\s*(.*?)\s*$/u.exec(line);
      if (key?.[1] === 'run') step.run = { no, value: key[2] };
      if (key?.[1] === 'if') step.condition = { no, value: key[2] };
      return;
    }
    const jobKey = /^ {4}([\w-]+):\s*(.*?)\s*$/u.exec(line);
    if (jobKey?.[1] === 'runs-on') job.runsOn = jobKey[2];
    if (jobKey?.[1] === 'if') job.condition = { no, value: jobKey[2] };
    const os = /^ {8}os:\s*(.*?)\s*$/u.exec(line)?.[1];
    if (os !== undefined)
      job.os =
        /^\[(.*)\]$/u
          .exec(os)?.[1]
          .split(',')
          .map((name) => name.trim()) ?? fail(no, `the matrix \`os\` is not an inline list: ${os}`);
    if (/^ {8}(?:include|exclude):/u.test(line))
      fail(no, `a matrix include or exclude changes the platforms: ${line.trim()}`);
  });
  closeStep();
  return found;
}

/**
 * The `tests/*.mjs` that the `check-quality` source runs, which CI runs on the Linux job only: the `testTable` entries and the
 * `nodeTask` calls, not a path in a comment or in another string.
 */
function qualityTests(text) {
  const names = new Set();
  let inTable = false;
  let sawTable = false;
  text.split(/\r?\n/u).forEach((line, index) => {
    if (/^\s*\/\//u.test(line)) return;
    if (!inTable) {
      if (/^const testTable = \[\s*$/u.test(line)) {
        inTable = true;
        sawTable = true;
        return;
      }
      // A call names its key and script as literals on one line; the only other call passes on the testTable entry's `key, script`.
      for (const [call, script] of line.matchAll(/\bnodeTask\((?:'\w+', '([^']+)'|key, script\b)?/gu)) {
        if (call === 'nodeTask(')
          assert.fail(`check-quality line ${index + 1}: unrecognised nodeTask call: ${line.trim()}`);
        const test = /^tests\/([\w-]+)\.mjs$/u.exec(script ?? '')?.[1];
        if (test !== undefined) names.add(test);
      }
      return;
    }
    const entry = /^\s*\['\w+', 'tests\/([\w-]+)\.mjs'\],?(\];)?\s*$/u.exec(line);
    if (entry) {
      names.add(entry[1]);
      inTable = entry[2] === undefined;
      return;
    }
    if (/^\s*\];\s*$/u.test(line)) {
      inTable = false;
      return;
    }
    assert.fail(`check-quality line ${index + 1}: unrecognised testTable entry: ${line.trim()}`);
  });
  assert.ok(sawTable, 'check-quality names no testTable, so its tests cannot be read');
  return names;
}

/**
 * Describes each test CI or `check-quality` runs that the manifest does not cover, and each exemption that is not valid.
 * A `tests/` row that declares win32 also needs a Windows job of a push or pull request.
 * `exemptions` and `windowsExemptions` map a test name to its reason.
 */
function ciCoverageGaps({ workflow, quality, checks, exemptions, windowsExemptions = {} }) {
  const rows = new Map();
  for (const check of checks) {
    const [command, script] = check.argv;
    const name =
      check.argv.join(' ') === HOST_RUN
        ? HOST_TEST
        : command === 'node'
          ? /^tests\/([\w-]+)\.mjs$/u.exec(script ?? '')?.[1]
          : undefined;
    if (name !== undefined) rows.set(name, check.platforms);
  }
  const matrix = new Map();
  const dispatchOnly = new Set();
  for (const { test, platforms, dispatchOnly: manual } of workflowTests(workflow)) {
    if (manual) {
      dispatchOnly.add(test);
      continue;
    }
    matrix.set(test, [...new Set([...(matrix.get(test) ?? []), ...platforms])]);
  }
  const everyRun = new Set([...matrix.keys(), ...dispatchOnly, ...qualityTests(quality)]);
  const gaps = [];
  for (const [test, reason] of Object.entries(exemptions)) {
    if (!String(reason ?? '').trim()) gaps.push(`${test}: the exemption needs a reason`);
    if (!everyRun.has(test))
      gaps.push(`${test}: the exemption names a test that neither the workflow nor check-quality runs`);
    if (rows.has(test)) gaps.push(`${test}: the exemption names a test that has a row`);
    if (matrix.has(test)) gaps.push(`${test}: the workflow runs it on every push, so it needs a row, not an exemption`);
  }
  const onWindows = (test) => matrix.get(test)?.includes('win32') === true;
  const needsWindows = [...rows.keys()].filter((test) => test !== HOST_TEST && rows.get(test).includes('win32')).sort();
  for (const [test, reason] of Object.entries(windowsExemptions)) {
    if (!String(reason ?? '').trim()) gaps.push(`${test}: the Windows exemption needs a reason`);
    if (!needsWindows.includes(test))
      gaps.push(`${test}: the Windows exemption names a test with no row that declares win32`);
    if (onWindows(test)) gaps.push(`${test}: the Windows exemption names a test that a Windows job runs`);
  }
  for (const test of needsWindows) {
    if (!onWindows(test) && !Object.hasOwn(windowsExemptions, test))
      gaps.push(`${test}: the row declares win32 and no Windows job of a push or pull request runs it`);
  }
  for (const test of [...rows.keys()].sort()) {
    if (!everyRun.has(test))
      gaps.push(`${test}: the row names a test that neither the workflow nor check-quality runs`);
  }
  for (const test of [...everyRun].sort()) {
    if (rows.has(test)) {
      const missing = (matrix.get(test) ?? []).filter((platform) => !rows.get(test).includes(platform));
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
const QUALITY = ['const testTable = [', "  ['a', 'tests/quality-only.mjs'],", "  ['b', 'tests/both.mjs'],];"].join(
  '\n',
);
const row = (name, platforms) => ({ id: name, argv: ['node', `tests/${name}.mjs`, '.'], platforms });
const sound = {
  workflow: WORKFLOW,
  quality: QUALITY,
  checks: [row('both', ['linux', 'win32']), row('win-only', ['win32'])],
  exemptions: { manual: 'builds a package', 'quality-only': 'check-quality runs it on Linux only' },
};
const gapsWith = (change) => ciCoverageGaps({ ...sound, ...change });

assert.deepEqual(
  workflowTests(WORKFLOW),
  [
    { test: 'both', platforms: ['linux', 'win32'], dispatchOnly: false },
    { test: 'win-only', platforms: ['win32'], dispatchOnly: false },
    { test: 'manual', platforms: ['linux', 'win32'], dispatchOnly: true },
  ],
  'the workflow reader gives each test its platforms and event, across CRLF lines and a backslash path',
);
assert.deepEqual([...qualityTests(QUALITY)].sort(), ['both', 'quality-only']);
assert.deepEqual(ciCoverageGaps(sound), [], 'a covered, exempt and justified set has no gap');
assert.deepEqual(
  gapsWith({ checks: [row('win-only', ['win32'])] }),
  ['both: neither a row nor an exemption'],
  'a matrix test without a row',
);
assert.deepEqual(
  gapsWith({ exemptions: { manual: 'builds a package' } }),
  ['quality-only: neither a row nor an exemption'],
  'a check-quality test without a row or exemption',
);
assert.deepEqual(gapsWith({ exemptions: { ...sound.exemptions, manual: '  ' } }), [
  'manual: the exemption needs a reason',
]);
assert.deepEqual(gapsWith({ exemptions: { ...sound.exemptions, ghost: 'nothing runs it' } }), [
  'ghost: the exemption names a test that neither the workflow nor check-quality runs',
]);
assert.deepEqual(gapsWith({ checks: [...sound.checks, row('manual', ['linux'])] }), [
  'manual: the exemption names a test that has a row',
]);
assert.deepEqual(
  gapsWith({ exemptions: { ...sound.exemptions, both: 'skipped' }, checks: [row('win-only', ['win32'])] }),
  ['both: the workflow runs it on every push, so it needs a row, not an exemption'],
);
assert.deepEqual(
  gapsWith({ checks: [row('both', ['linux']), row('win-only', ['win32'])] }),
  ['both: the row omits win32, where the workflow runs it'],
  'a row that omits a platform of the matrix',
);
assert.throws(
  () => workflowTests(WORKFLOW.replace("runner.os == 'Windows'", 'github.ref == main')),
  /unrecognised step condition/u,
);

// The reader accepts the shapes the workflow uses today and fails, naming the line, on any other that could change the inventory or the platforms.
const workflowWith = ({
  runsOn = '${{ matrix.os }}',
  matrix = ['        os: [ubuntu-latest, windows-latest]'],
  jobIf = [],
  steps,
}) =>
  [
    'jobs:',
    '  platforms:',
    ...jobIf,
    `    runs-on: ${runsOn}`,
    ...(matrix ? ['    strategy:', '      matrix:', ...matrix] : []),
    '    steps:',
    ...steps,
    '',
  ].join('\n');
const stepRun = (command) => ['      - name: step', `        run: ${command}`];
const testsOf = (workflow) =>
  workflowTests(workflow).map(
    ({ test, platforms, dispatchOnly }) => `${test}:${platforms.join('+')}${dispatchOnly ? ':manual' : ''}`,
  );
for (const command of ['node "./tests/quoted.mjs" .', "node './tests\\quoted.mjs' .", 'node ./tests/quoted.mjs .']) {
  assert.deepEqual(
    testsOf(workflowWith({ steps: stepRun(command) })),
    ['quoted:linux+win32'],
    `a quoted or ./ path is a run of the test: ${command}`,
  );
}
assert.deepEqual(
  testsOf(
    workflowWith({
      steps: [
        '      # - run: node tests/commented.mjs .',
        '      - name: step',
        '        # run: node tests/commented.mjs .',
        '        run: node tests/real.mjs .',
      ],
    }),
  ),
  ['real:linux+win32'],
  'a comment line runs nothing',
);
for (const command of [
  'echo "node tests/echoed.mjs ."',
  'node tests/a.mjs . && node tests/b.mjs .',
  'node tests/a.mjs . # note',
]) {
  assert.throws(
    () => workflowTests(workflowWith({ steps: stepRun(command) })),
    /line 9: .*tests/u,
    `a form that is not a plain node run fails, naming the line: ${command}`,
  );
}
assert.throws(
  () =>
    workflowTests(
      workflowWith({ steps: ['      - name: step', '        run: |', '          node tests/block.mjs .'] }),
    ),
  /line 10: .*node tests\/block\.mjs/u,
  'a test inside a run block fails, naming the line',
);
assert.throws(
  () => workflowTests(workflowWith({ steps: ['      - name: node tests/named.mjs', '        run: echo hi'] })),
  /line 8: .*tests\/named\.mjs/u,
  'a test named outside a run line fails',
);
assert.throws(
  () =>
    workflowTests(
      workflowWith({
        runsOn: '${{ matrix.os }}',
        matrix: ['        os:', '          - ubuntu-latest', '          - windows-latest'],
        steps: stepRun('node tests/a.mjs .'),
      }),
    ),
  /line 6: .*os/u,
  'a matrix os written as a block list fails',
);
assert.throws(
  () =>
    workflowTests(
      workflowWith({
        runsOn: '${{ matrix.os }}',
        matrix: ['        node: [24]'],
        steps: stepRun('node tests/a.mjs .'),
      }),
    ),
  /matrix/u,
  'a matrix without an os entry fails',
);
assert.throws(
  () =>
    workflowTests(
      workflowWith({
        runsOn: '${{ matrix.os }}',
        matrix: ['        os: [ubuntu-latest]', '        include:'],
        steps: stepRun('node tests/a.mjs .'),
      }),
    ),
  /line 7: .*include/u,
  'a matrix include fails',
);
for (const condition of [
  "github.event_name != 'workflow_dispatch'",
  "github.event_name == 'workflow_dispatch' || github.event_name == 'push'",
  "runner.os == 'Windows' && github.ref == 'x'",
  "runner.os != 'Windows'",
]) {
  assert.throws(
    () =>
      workflowTests(
        workflowWith({ steps: ['      - name: step', `        if: ${condition}`, '        run: node tests/a.mjs .'] }),
      ),
    /line 9: unrecognised step condition/u,
    `an inexact condition fails: ${condition}`,
  );
}
assert.deepEqual(
  testsOf(workflowWith({ steps: ['      - name: lint', "        if: github.ref == 'x'", '        run: npm ci'] })),
  [],
  'a condition of a step that runs no test is not read',
);
assert.deepEqual(
  testsOf(
    workflowWith({
      steps: [
        '      - name: step',
        "        if: github.event_name == 'workflow_dispatch'",
        '        run: node tests/a.mjs .',
      ],
    }),
  ),
  ['a:linux+win32:manual'],
);
assert.deepEqual(
  testsOf(
    workflowWith({
      runsOn: 'ubuntu-latest',
      matrix: null,
      steps: ['      - name: step', "        if: runner.os == 'Windows'", '        run: node tests/a.mjs .'],
    }),
  ),
  ['a:'],
  'a runner condition intersects the job platforms: a Windows-only step in a Linux job runs nowhere',
);
assert.deepEqual(
  testsOf(
    workflowWith({
      steps: ['      - name: step', "        if: runner.os == 'Linux'", '        run: node tests/a.mjs .'],
    }),
  ),
  ['a:linux'],
);
assert.throws(
  () =>
    workflowTests(
      workflowWith({
        jobIf: ["    if: github.event_name == 'workflow_dispatch'"],
        steps: stepRun('node tests/a.mjs .'),
      }),
    ),
  /line 3: .*job condition/u,
  'a job condition that can change where a test runs fails',
);
assert.deepEqual(
  testsOf(
    workflowWith({
      jobIf: ["    if: needs.classify.outputs.docs_only != 'true'"],
      steps: stepRun('node tests/a.mjs .'),
    }),
  ),
  ['a:linux+win32'],
);

const noWindows = (test) => `${test}: the row declares win32 and no Windows job of a push or pull request runs it`;

// The platform tests are split over several parallel jobs: a test counts on the platforms of the job that runs it, and a step dropped from every job is refused.
const splitJob = (id, steps, matrix = '[ubuntu-latest, windows-latest]') => [
  `  ${id}:`,
  '    runs-on: ${{ matrix.os }}',
  '    strategy:',
  '      matrix:',
  `        os: ${matrix}`,
  '    steps:',
  ...steps,
];
const splitWorkflow = ({
  dispatch = ['node tests/launcher.mjs .'],
  review = ['node tests/handoff.mjs .', 'node tests/prepare.mjs .'],
  rest = ['node tests/other.mjs .'],
  restMatrix,
} = {}) =>
  [
    'jobs:',
    ...splitJob(
      'platforms-dispatch',
      dispatch.flatMap((command) => stepRun(command)),
    ),
    ...splitJob(
      'platforms-review',
      review.flatMap((command) => stepRun(command)),
    ),
    ...splitJob(
      'platforms',
      rest.flatMap((command) => stepRun(command)),
      restMatrix,
    ),
    '',
  ].join('\n');
const splitChecks = (names) => names.map((name) => row(name, ['linux', 'win32']));
const splitNames = ['launcher', 'handoff', 'prepare', 'other'];
const splitGaps = (workflow, checks = splitChecks(splitNames)) =>
  ciCoverageGaps({ workflow, quality: QUALITY, checks, exemptions: {} }).filter(
    (gap) => !/^(both|quality-only):/u.test(gap),
  );
assert.deepEqual(
  testsOf(splitWorkflow()),
  ['launcher:linux+win32', 'handoff:linux+win32', 'prepare:linux+win32', 'other:linux+win32'],
  'each job of the split gives its tests the matrix platforms',
);
assert.deepEqual(
  splitGaps(splitWorkflow()),
  [],
  'a test in each of the three jobs, with a row for both platforms, has no gap',
);
assert.deepEqual(
  splitGaps(splitWorkflow({ review: ['node tests/handoff.mjs .'] })),
  [noWindows('prepare'), 'prepare: the row names a test that neither the workflow nor check-quality runs'],
  'a step dropped from every job is refused',
);
assert.deepEqual(
  splitGaps(splitWorkflow({ dispatch: [], rest: ['node tests/other.mjs .', 'node tests/launcher.mjs .'] })),
  [],
  'a test moved to another job is still run',
);
assert.deepEqual(
  splitGaps(splitWorkflow({ dispatch: [] })),
  [noWindows('launcher'), 'launcher: the row names a test that neither the workflow nor check-quality runs'],
  'a test removed from its job and added to none is refused',
);
assert.deepEqual(
  splitGaps(
    splitWorkflow({ restMatrix: '[ubuntu-latest, windows-latest]' }),
    splitChecks(splitNames).map((check) => (check.id === 'other' ? row('other', ['linux']) : check)),
  ),
  ['other: the row omits win32, where the workflow runs it'],
  'a row that omits a platform of its job in the split',
);
assert.deepEqual(
  splitGaps(
    splitWorkflow({ restMatrix: '[ubuntu-latest]' }),
    splitChecks(splitNames).map((check) => (check.id === 'other' ? row('other', ['linux']) : check)),
  ),
  [],
  'a job with a smaller matrix needs only its platforms',
);

// The Claude Code hook test (`claude plugin test`) is a host test, not a `tests/*.mjs` file: it is read as `claude-plugin-test`.
const hostRow = (platforms) => ({ id: 'claude-plugin-test', argv: HOST_RUN.split(' '), platforms });
const withHost = `${WORKFLOW}${['      - name: host', `        run: ${HOST_RUN}`, ''].join('\r\n')}`;
const hostWorkflow = (...extra) =>
  workflowWith({ steps: ['      - name: host', ...extra, `        run: ${HOST_RUN}`] });
assert.deepEqual(
  testsOf(hostWorkflow()),
  ['claude-plugin-test:linux+win32'],
  'the host test step is a run, with the matrix platforms',
);
assert.deepEqual(testsOf(hostWorkflow("        if: runner.os == 'Windows'")), ['claude-plugin-test:win32']);
assert.deepEqual(
  ciCoverageGaps({ ...sound, workflow: withHost }),
  ['claude-plugin-test: neither a row nor an exemption'],
  'a host test step without a row',
);
assert.deepEqual(
  ciCoverageGaps({ ...sound, workflow: withHost, checks: [...sound.checks, hostRow(['linux', 'win32'])] }),
  [],
  'a host test step with a row',
);
assert.deepEqual(
  ciCoverageGaps({ ...sound, workflow: withHost, checks: [...sound.checks, hostRow(['linux'])] }),
  ['claude-plugin-test: the row omits win32, where the workflow runs it'],
  'a host row that omits a platform',
);
assert.deepEqual(
  ciCoverageGaps({
    ...sound,
    workflow: withHost,
    exemptions: { ...sound.exemptions, 'claude-plugin-test': 'the host is not installed here' },
  }),
  ['claude-plugin-test: the workflow runs it on every push, so it needs a row, not an exemption'],
);
for (const command of [`echo "${HOST_RUN}"`, `${HOST_RUN} --verbose`, `${HOST_RUN} && node tests/a.mjs .`]) {
  assert.throws(
    () => workflowTests(workflowWith({ steps: stepRun(command) })),
    /line 9: /u,
    `a host test form that is not the plain run fails, naming the line: ${command}`,
  );
}

const qualityWith = (...lines) =>
  [
    'const testTable = [',
    ...lines,
    '];',
    'const tasks = [',
    "  nodeTask('direct', 'tests/direct.mjs', source),",
    '];',
  ].join('\n');
assert.deepEqual(
  [...qualityTests(qualityWith("  ['a', 'tests/a.mjs'],"))].sort(),
  ['a', 'direct'],
  'a test counts from a table entry and from a nodeTask call',
);
assert.deepEqual(
  [...qualityTests(qualityWith("  // ['b', 'tests/commented.mjs'],", "  ['a', 'tests/a.mjs'],"))].sort(),
  ['a', 'direct'],
  'a commented entry is not a run',
);
assert.deepEqual(
  [
    ...qualityTests(
      `${qualityWith("  ['a', 'tests/a.mjs'],")}\n// nodeTask('c', 'tests/commented.mjs')\nconst note = "['s', 'tests/stringy.mjs']";\nconst reported = ['tests/listed.mjs'];`,
    ),
  ].sort(),
  ['a', 'direct'],
  'a comment or another string is not a run',
);
assert.throws(
  () => qualityTests(qualityWith("  ['a', 'tests/a.mjs'],", "  ['b',", "    'tests/split.mjs'],")),
  /line 3: .*testTable/u,
  'a table entry in an unknown shape fails, naming the line',
);
assert.throws(() => qualityTests('const tasks = [];'), /testTable/u, 'a source without the table fails');
assert.throws(
  () => qualityTests(`${qualityWith()}\n  nodeTask('wrapped',\n    'tests/wrapped.mjs', source),`),
  /line 6: .*nodeTask/u,
  'a nodeTask call split across lines fails, naming the line',
);
assert.deepEqual(
  [...qualityTests(`${qualityWith()}\n  ...(extra ? [nodeTask('inline', 'tests/inline.mjs', source)] : []),`)].sort(),
  ['direct', 'inline'],
  'a nodeTask call inside an expression is a run',
);

// A row that declares win32 needs a Windows job of a push or pull request, or a written reason.
const unrunOnWindows = {
  checks: [...sound.checks, row('quality-only', ['linux', 'win32'])],
  exemptions: { manual: 'builds a package' },
};
assert.deepEqual(gapsWith(unrunOnWindows), [noWindows('quality-only')], 'a test that only check-quality runs');
assert.deepEqual(
  gapsWith({ checks: [...sound.checks, row('manual', ['win32'])], exemptions: { 'quality-only': 'Linux only' } }),
  [noWindows('manual')],
  'a test that only a manual run runs',
);
assert.deepEqual(
  gapsWith({ workflow: WORKFLOW.replace('windows-latest', 'ubuntu-latest') }).filter((gap) =>
    gap.includes('declares win32'),
  ),
  [noWindows('both'), noWindows('win-only')],
  'a test that only Linux jobs run',
);
assert.deepEqual(
  gapsWith({ ...unrunOnWindows, windowsExemptions: { 'quality-only': 'needs a tool that Windows lacks' } }),
  [],
  'a listed test with a reason',
);
assert.deepEqual(gapsWith({ ...unrunOnWindows, windowsExemptions: { 'quality-only': ' ' } }), [
  'quality-only: the Windows exemption needs a reason',
]);
for (const [test, checks] of [
  ['ghost', sound.checks],
  ['linux-only', [...sound.checks, row('linux-only', ['linux'])]],
]) {
  assert.deepEqual(
    gapsWith({
      checks,
      windowsExemptions: { [test]: 'a reason' },
      exemptions: { ...sound.exemptions, 'linux-only': 'x' },
    }).filter((gap) => gap.includes('Windows exemption')),
    [`${test}: the Windows exemption names a test with no row that declares win32`],
  );
}
assert.deepEqual(gapsWith({ windowsExemptions: { both: 'a reason' } }), [
  'both: the Windows exemption names a test that a Windows job runs',
]);

// A step that runs even after an earlier step failed is read as a step with no condition.
const conditional = (condition) =>
  workflowWith({ steps: ['      - name: step', `        if: ${condition}`, '        run: node tests/a.mjs .'] });
assert.deepEqual(testsOf(conditional('${{ !cancelled() }}')), ['a:linux+win32']);
for (const condition of ['${{ always() }}', '!cancelled()', "${{ !cancelled() && runner.os == 'Linux' }}"]) {
  assert.throws(() => workflowTests(conditional(condition)), /line 9: unrecognised step condition/u, condition);
}

// The repository: the real workflow, check-quality and manifest, with the exemptions below.
// Tests with no row, each named so that a new test is never exempt by accident.
// `host-discovery` and `source-host-isolation` do not build the package: they use the one `platform-package` built in the same run.
const MANUAL_ONLY =
  'runs only in the manually dispatched workflow, on Linux and Windows, where it builds the native package or uses the package built there, with real hosts';
const QUALITY_ONLY =
  'runs only in check-quality, which CI runs on Linux; Windows gets no CI run of it and no local row';
// `platform-package` also runs `worktree-location`, and only the manually dispatched workflow runs `platform-package`.
const RUN_BY_PLATFORM_PACKAGE =
  'runs in check-quality, which CI runs on Linux, and inside platform-package, which only the manually dispatched workflow runs on Linux and Windows; no push or pull request run covers it on Windows and it has no local row';
const EXEMPT = {
  'platform-package': MANUAL_ONLY,
  'host-discovery': MANUAL_ONLY,
  'source-host-isolation': MANUAL_ONLY,
  'bun-release': QUALITY_ONLY,
  'bun-release-legacy': QUALITY_ONLY,
  'check-budgets': QUALITY_ONLY,
  'check-coverage-mode': QUALITY_ONLY,
  'check-quality-tools': QUALITY_ONLY,
  'check-test-budgets': QUALITY_ONLY,
  'ci-minutes': QUALITY_ONLY,
  'directory-sync-portability': QUALITY_ONLY,
  documentation: QUALITY_ONLY,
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
  'worktree-location': RUN_BY_PLATFORM_PACKAGE,
};
// Tests whose row declares win32 and that CI cannot run on Windows, each with the reason.
const WINDOWS_EXEMPT = {};
const read = (path) => readFileSync(join(source, path), 'utf8');
const { checks } = JSON.parse(read('.factory/verification.json'));
const gaps = ciCoverageGaps({
  workflow: read('.github/workflows/quality.yml'),
  quality: read('tools/check-quality.mjs'),
  checks,
  exemptions: EXEMPT,
  windowsExemptions: WINDOWS_EXEMPT,
});
assert.deepEqual(
  gaps,
  [],
  `tests that CI or check-quality runs without a verification row or exemption:\n${gaps.join('\n')}`,
);
console.log('verification-ci-coverage: PASS');
