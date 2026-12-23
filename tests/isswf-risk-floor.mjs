import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { FLOOR_LABEL, floorLine, parseFloorLine, riskFloors } = await import(
  pathToFileURL(join(source, 'tools', 'isswf-risk-floor-core.mjs'))
);

// Paths are built, not written as literals: the covers check reads a literal repository script path in a test as a script the test spawns.
const repo = (directory, name) => `${directory}/${name}`;
const GLOBS = ['.github/workflows/**', '.agents/hosts/**', repo('tools', 'factory-package.mjs')];
const clean = { globs: GLOBS, stamp: 'stamped', briefChecks: [], checks: [] };
const unchanged = (path) => ({ path, deleted: false, added: [], removed: [] });
const floors = ({ paths = [], changes = paths.map(unchanged), ...input }) =>
  riskFloors({ ...clean, ...input, changes });
const only = (list, dimension) => list.filter((floor) => floor.dimension === dimension);

// A person-only path in POSIX and Windows form raises the overall level to high, naming the path and the glob.
for (const path of ['.agents/hosts/claude-code.md', '.agents\\hosts\\claude-code.md', 'TOOLS/Factory-Package.mjs']) {
  const [floor, ...rest] = only(floors({ paths: [path] }), 'overall');
  assert.equal(rest.length, 0, path);
  assert.equal(floor?.level, 'high', `${path} floors the overall level`);
  assert.equal(floor.source, 'person-path');
  assert.ok(
    floor.reason.includes(path.replaceAll('\\', '/')) && GLOBS.some((glob) => floor.reason.includes(glob)),
    floor.reason,
  );
}

// A guard, check or hook path (the gate-tamper flags) floors Rollback cost at medium and names the flag.
for (const [path, flag] of [
  [repo('tools', 'isswf-record-guard-core.mjs'), 'check-tool'],
  [repo('tools', 'check-quality.mjs'), 'check-tool'],
  ['hooks/hooks.json', 'hook'],
  ['tooling/quality/test-budgets.json', 'quality'],
]) {
  const [floor] = only(floors({ paths: [path] }), 'rollback-cost');
  assert.equal(floor?.level, 'medium', path);
  assert.equal(floor.source, 'gate-flag');
  assert.ok(floor.reason.includes(path) && floor.reason.includes(flag), floor.reason);
}
// A test file's own flags (a skipped test) are not a check or guard change.
assert.deepEqual(floors({ paths: [repo('tests', 'isswf-flow.mjs')] }), []);

// A weakened or deleted test lowers what the checks prove, so it floors Verification at medium; a test that gains assertions does not.
const checked = repo('tests', 'kept.mjs');
for (const [change, flag] of [
  [{ deleted: true }, 'test-deleted'],
  [{ added: ["test.skip('later');"] }, 'test-skip'],
  [{ removed: ['assert.ok(first);', 'assert.ok(second);'], added: ['assert.ok(first);'] }, 'test-assertions-removed'],
]) {
  const [floor, ...rest] = floors({ changes: [{ ...unchanged(checked), ...change }] });
  assert.equal(rest.length, 0, flag);
  assert.deepEqual([floor?.dimension, floor?.level, floor?.source], ['verification', 'medium', 'gate-flag'], flag);
  assert.ok(floor.reason.includes(checked) && floor.reason.includes(flag), floor.reason);
}
assert.deepEqual(floors({ changes: [{ ...unchanged(checked), added: ['assert.ok(more);'] }] }), []);

// A path the project declares floors like a built-in one, under a Windows spelling too.
for (const [guards, path, flag] of [
  [{ ciPaths: ['pipelines\\**'] }, 'Pipelines\\release.yml', 'workflow'],
  [{ qualityPaths: ['config/lint.toml'] }, 'config/lint.toml', 'quality'],
]) {
  const [floor] = only(floors({ paths: [path], guards }), 'rollback-cost');
  assert.equal(floor?.level, 'medium', path);
  assert.ok(floor.reason.includes(path.replaceAll('\\', '/')) && floor.reason.includes(flag), floor.reason);
}

// A declared authority, persisted-key or state-directory path floors Rollback cost at medium; initiative records alone do not.
for (const [path, kind] of [
  [repo('tools', 'isswf-dispatch-core.mjs'), 'authority'],
  [repo('tools', 'isswf-locked-installs-core.mjs'), 'authority'],
  [repo('tools', 'isswf-plan-core.mjs'), 'persisted-key'],
  ['.factory/dispatch-selection.json', 'persisted-key'],
  [repo('tools', 'project-state.mjs'), 'state-directory'],
  [repo('tools', 'state-migration.mjs'), 'state-directory'],
]) {
  const [floor] = only(floors({ paths: [path] }), 'rollback-cost');
  assert.equal(floor?.level, 'medium', path);
  assert.equal(floor.source, 'declared-path');
  assert.ok(floor.reason.includes(path) && floor.reason.includes(kind), floor.reason);
}
assert.deepEqual(
  floors({ paths: ['.factory/initiatives/I0001/jobs/J001/A001.md', '.isswf/initiatives/I0001/plan.md'] }),
  [],
);

// A candidate without a job-tier stamp makes Verification poor (grade 3, `high`), whether the store says unstamped or cannot be read.
for (const stamp of ['unstamped', 'unreadable']) {
  const [floor] = only(floors({ stamp }), 'verification');
  assert.equal(floor?.level, 'high', stamp);
  assert.equal(floor.source, 'no-stamp');
  assert.ok(floor.reason.includes('job-tier') && floor.reason.includes(stamp), floor.reason);
}

// A brief-named check without a result in the checks block makes Verification poor; an eligible check decides it by its result or its skip; a check the selector marks not-eligible does not floor.
const ran = { argv: ['node', repo('tests', 'a.mjs'), '.'], commit: null, exitCode: 1, signal: null, timedOut: false };
const brief = [
  'node tests/a.mjs .',
  'git diff --check',
  'node tests/b.mjs .',
  'node tests/c.mjs .',
  'node tests/d.mjs .',
];
const checks = [
  { argv: ['git', 'diff', '--check', 'x', 'y'], covers: ['git diff --check'], exitCode: 0, timedOut: false },
  ran,
  { argv: ['node', repo('tests', 'b.mjs'), '.'], exitCode: null, timedOut: true },
  { argv: ['node', repo('tests', 'c.mjs'), '.'], exitCode: 1, timedOut: false, notObserved: 'missing-module' },
];
const unrun = only(floors({ briefChecks: brief, checks }), 'verification');
assert.deepEqual(
  unrun.map((floor) => floor.source),
  ['check-without-result', 'check-without-result', 'check-without-result'],
);
for (const [floor, command] of unrun.map((floor, index) => [
  floor,
  ['node tests/b.mjs .', 'node tests/c.mjs .', 'node tests/d.mjs .'][index],
])) {
  assert.equal(floor.level, 'high');
  assert.ok(floor.reason.includes(command), floor.reason);
}
assert.deepEqual(
  floors({ briefChecks: brief.slice(0, 2), checks }),
  [],
  'a failed check still has a result, and the range check covers the bare diff check',
);

// The job-tier verify command has a placeholder, so the selector never runs it: it is not-eligible and does not floor, while an eligible check skipped for its checkout does.
const verify = 'node tools/isswf-verify.mjs --project <worktree> --tier job';
const passing = [
  { argv: ['git', 'diff', '--check', 'x', 'y'], covers: ['git diff --check'], exitCode: 0, timedOut: false },
  { ...ran, exitCode: 0 },
];
const placeholderBrief = ['node tests/a.mjs .', 'git diff --check', verify];
assert.deepEqual(
  floors({ briefChecks: placeholderBrief, checks: passing, skipped: [{ command: verify, reason: 'not-eligible' }] }),
  [],
  'a not-eligible check does not floor',
);
assert.deepEqual(
  floors({
    briefChecks: [...placeholderBrief, 'node tests/e.mjs .'],
    checks: passing,
    skipped: [
      { command: verify, reason: 'not-eligible' },
      { command: 'node tests/e.mjs .', reason: 'not-in-brief' },
    ],
  }),
  [],
  'a not-in-brief entry does not floor',
);
// The job-tier stamp answer is the row's reason: the `no-stamp` floor alone reports a missing stamp, so no row reason floors a check without a result.
for (const reason of ['job-tier-stamped', 'job-tier-not-stamped', 'job-tier-stamp-unreadable'])
  assert.deepEqual(
    floors({ briefChecks: placeholderBrief, checks: passing, skipped: [{ command: verify, reason }] }),
    [],
    `${reason} does not floor`,
  );

const skippedRun = only(
  floors({
    briefChecks: [...placeholderBrief, 'node tests/e.mjs .'],
    checks: passing,
    skipped: [
      { command: verify, reason: 'not-eligible' },
      { command: 'node tests/e.mjs .', reason: 'checkout-not-clean' },
    ],
  }),
  'verification',
);
assert.deepEqual(
  skippedRun.map((floor) => floor.source),
  ['check-without-result'],
);
assert.ok(skippedRun[0].reason.includes('node tests/e.mjs .'), skippedRun[0].reason);

// No floor applies when none of the sources hold, and the floor line says so.
assert.deepEqual(floors({ paths: ['docs/en/operations.md', repo('tools', 'isswf-status.mjs')] }), []);
assert.equal(parseFloorLine(`- ${floorLine([])}`).length, 0);
assert.ok(floorLine([]).startsWith(`${FLOOR_LABEL} none`), floorLine([]));

// The line is one line, one segment per floored dimension with the highest level, and reads back to those dimension levels.
const mixed = floors({
  paths: ['.agents/hosts/a.md', repo('tools', 'isswf-plan-core.mjs'), repo('tools', 'project-state.mjs')],
  stamp: 'unstamped',
});
const line = floorLine(mixed);
assert.ok(line.startsWith(`${FLOOR_LABEL} `) && !line.includes('\n'), line);
assert.deepEqual(parseFloorLine(`- ${line}`), [
  { dimension: 'overall', level: 'high' },
  { dimension: 'rollback-cost', level: 'medium' },
  { dimension: 'verification', level: 'high' },
]);
assert.ok(
  line.includes('.agents/hosts/a.md') &&
    line.includes(repo('tools', 'isswf-plan-core.mjs')) &&
    line.includes('unstamped'),
  line,
);
console.log('isswf-risk-floor ok');
