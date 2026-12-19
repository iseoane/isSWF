import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { gateTamperFlags, isTestPath, patchLines, unnamedFlags } = await import(
  pathToFileURL(join(source, 'tools', 'isswf-gate-tamper-core.mjs'))
);

const change = (path, { added = [], removed = [], deleted = false } = {}) => ({ path, deleted, added, removed });
const flagsOf = (...changes) => gateTamperFlags(changes).map(({ flag, path }) => `${flag} ${path}`);

// Each judging surface is flagged, in the Linux and the Windows spelling of its path.
assert.deepEqual(flagsOf(change('.github/workflows/quality.yml')), ['workflow .github/workflows/quality.yml']);
assert.deepEqual(flagsOf(change('.github\\Workflows\\quality.yml')), ['workflow .github/Workflows/quality.yml']);
assert.deepEqual(flagsOf(change('tooling/quality/test-budgets.json')), ['quality tooling/quality/test-budgets.json']);
// The persisted verification.json says which checks the job tier runs and what each covers.
assert.deepEqual(flagsOf(change('.factory\\Verification.json')), ['quality .factory/Verification.json']);
assert.deepEqual(flagsOf(change('.factory/initiatives/I0001/plan.md')), []);
// Named without the `tools/` prefix: a repository path in a string would make the verification row cover each of these files.
for (const name of [
  'check-quality.mjs',
  'isswf-record-guard-core.mjs',
  'isswf-verify.mjs',
  'isswf-integration-gate-core.mjs',
  'isswf-flow-core.mjs',
  'isswf-gate-tamper-core.mjs',
]) {
  const path = `tools/${name}`;
  assert.deepEqual(flagsOf(change(path)), [`check-tool ${path}`], path);
}
for (const path of ['.githooks/pre-push', 'hooks/hooks.json', '.claude/settings.json'])
  assert.deepEqual(flagsOf(change(path)), [`hook ${path}`], path);

// Tests: a skip added, an assertion removed with none added back, and a deleted file are each their own flag.
assert.deepEqual(flagsOf(change('tests/a.mjs', { added: ["test.skip('a', () => {});"] })), ['test-skip tests/a.mjs']);
assert.deepEqual(flagsOf(change('src/a.test.ts', { added: ["xit('a', () => {});"] })), ['test-skip src/a.test.ts']);
assert.deepEqual(flagsOf(change('tests/a.mjs', { added: ['spawn(cmd, { skip: true });'] })), ['test-skip tests/a.mjs']);
assert.deepEqual(
  flagsOf(change('tests/a.mjs', { removed: ['assert.equal(a, 1);', 'assert.ok(b);'], added: ['assert.equal(a, 1);'] })),
  ['test-assertions-removed tests/a.mjs'],
);
assert.deepEqual(flagsOf(change('tests/a.mjs', { removed: ['expect(a).toBe(1);'] })), [
  'test-assertions-removed tests/a.mjs',
]);
assert.deepEqual(flagsOf(change('tests/a.mjs', { deleted: true })), ['test-deleted tests/a.mjs']);

// Negative cases: ordinary changes are not flagged.
assert.deepEqual(
  flagsOf(
    change('src/a.mjs', { added: ['it.skip();'] }),
    change('docs/en/operations.md'),
    change(`tools/${'isswf-plan.mjs'}`),
    change(`hooks/${'register.tsx'}`),
    change('.github/CODEOWNERS'),
    change('tooling/other/a.json'),
  ),
  [],
);
assert.deepEqual(
  flagsOf(change('tests/a.mjs', { added: ['assert.equal(a, 2);', 'assert.ok(c);'], removed: ['assert.equal(a, 1);'] })),
  [],
  'a test that gains assertions',
);
assert.deepEqual(
  flagsOf(change('tests/a.mjs', { added: ['const skipped = 1; // skip the cache'], removed: ['const x = 1;'] })),
  [],
  'the word skip alone',
);
assert.deepEqual(flagsOf(change('src/a.mjs', { deleted: true })), [], 'a deleted source file is not a deleted test');

assert.equal(isTestPath('tests/support/x.mjs'), true);
assert.equal(isTestPath('src/a.spec.js'), true);
assert.equal(isTestPath('src/latest.mjs'), false);

assert.deepEqual(
  patchLines(
    'diff --git a/t b/t\n--- a/t\n+++ b/t\n@@ -1,2 +1,2 @@\n-assert.ok(a);\n+assert.ok(b);\n context\n--x\n++y\n',
  ),
  { added: ['assert.ok(b);', '+y'], removed: ['assert.ok(a);', '-x'] },
);

// A flag is named only by the token `gate-tamper:<flag>`, whole and in any case, with nothing glued to its left, in a review whose aggregate verdict is pass.
const review = (verdict, body) =>
  `# review\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n${body}\n`;
const flags = [
  { flag: 'test-skip', path: 'tests/a.mjs' },
  { flag: 'workflow', path: '.github/workflows/q.yml' },
  { flag: 'workflow', path: '.github/workflows/r.yml' },
];
assert.deepEqual(
  unnamedFlags(flags, [review('pass', 'Gate-tamper:test-skip is justified.\nThe workflow change was read.')]),
  ['workflow'],
);
assert.deepEqual(unnamedFlags(flags, [review('pass', 'gate-tamper:test-skipped')]), ['test-skip', 'workflow']);
assert.deepEqual(unnamedFlags(flags, [review('pass', 'gate-tamper:test-skip, gate-tamper:workflow')]), []);
assert.deepEqual(
  unnamedFlags(flags, [review('pass', 'xgate-tamper:test-skip and a-gate-tamper:workflow')]),
  ['test-skip', 'workflow'],
  'a prefix glued to the token does not name it',
);
assert.deepEqual(
  unnamedFlags(flags, [review('pass', '(gate-tamper:test-skip) `gate-tamper:workflow`')]),
  [],
  'punctuation before the token is not glue',
);
assert.deepEqual(
  unnamedFlags(flags, [review('fail', 'gate-tamper:test-skip gate-tamper:workflow')]),
  ['test-skip', 'workflow'],
  'a failing review does not name a flag',
);
assert.deepEqual(
  unnamedFlags(flags, [review('inconclusive', 'gate-tamper:test-skip'), review('pass', 'gate-tamper:workflow')]),
  ['test-skip'],
  'each review counts by its own verdict',
);
assert.deepEqual(
  unnamedFlags(flags, ['gate-tamper:test-skip gate-tamper:workflow']),
  ['test-skip', 'workflow'],
  'a record without an aggregate verdict names nothing',
);
assert.deepEqual(unnamedFlags([], []), []);

console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
