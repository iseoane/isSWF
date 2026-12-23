import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { initRepository } from './support/git-fixture.mjs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { judgedChanges } = await import(pathToFileURL(join(source, 'tools/isswf-gate-tamper-changes.mjs')));
const { gateTamperFlags, isTestPath, parseProjectGuards, patchLines, unnamedFlags } = await import(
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

// The verification manifest of either state directory, and the CI files of the usual systems.
assert.deepEqual(flagsOf(change('.isswf/verification.json')), ['quality .isswf/verification.json']);
assert.deepEqual(flagsOf(change('.isswf\\Verification.json')), ['quality .isswf/Verification.json']);
for (const path of [
  '.github/actions/setup/action.yml',
  '.gitlab-ci.yml',
  'Jenkinsfile',
  'services/api/Jenkinsfile',
  '.circleci/config.yml',
  'azure-pipelines.yml',
  'azure-pipelines.yaml',
  '.azure-pipelines/build.yml',
  'bitbucket-pipelines.yml',
  '.travis.yml',
  '.buildkite/pipeline.yml',
  '.drone.yml',
  '.woodpecker.yml',
  '.woodpecker/test.yml',
  'appveyor.yml',
])
  assert.deepEqual(flagsOf(change(path)), [`workflow ${path}`], path);
assert.deepEqual(flagsOf(change('.circleci\\config.yml')), ['workflow .circleci/config.yml']);
assert.deepEqual(flagsOf(change('docs/gitlab-ci.md'), change('src/jenkins.py'), change('config/travis.yml')), []);

// Test files of each language, by name or directory, in both spellings of their path.
for (const path of [
  'pkg/a_test.go',
  'pkg/test_a.py',
  'pkg/a_test.py',
  'conftest.py',
  'spec/a_spec.rb',
  'lib/a_test.rb',
  'spec/support/helper.rb',
  'src/ATest.java',
  'src/UserTests.java',
  'src/UserIT.java',
  'src/TestUser.java',
  'src/UserTest.kt',
  'src/UserTest.cs',
  'src/UserTests.cs',
  'src/UnitTest1.cs',
  'shop/tests.py',
  'src/Button.spec.vue',
  'src/a.test.php',
]) {
  assert.deepEqual(flagsOf(change(path, { deleted: true })), [`test-deleted ${path}`], path);
  assert.deepEqual(flagsOf(change(path.replaceAll('/', '\\'), { deleted: true })), [`test-deleted ${path}`], path);
}
for (const path of [
  'src/Latest.java',
  'src/contest.py',
  'src/inspector.rb',
  'src/Testimony.java',
  'src/latest.kt',
  'src/Contest.cs',
  'src/attest.go',
  'api/openapi.spec.json',
  'docs/login.spec.md',
])
  assert.deepEqual(flagsOf(change(path, { deleted: true })), [], path);

// A skip added in each language.
for (const [path, line] of [
  ['src/ATest.java', '  @Disabled'],
  ['src/ATest.java', '  @Disabled("flaky")'],
  ['src/ATest.java', '  @Ignore'],
  ['src/ATest.java', '    Assumptions.assumeTrue(ready);'],
  ['src/ATest.kt', '    assumeTrue(ready)'],
  ['pkg/test_a.py', '@pytest.mark.skip'],
  ['pkg/test_a.py', '@pytest.mark.skip(reason="x")'],
  ['pkg/test_a.py', '@pytest.mark.skipif(sys.platform == "win32", reason="x")'],
  ['pkg/test_a.py', '@pytest.mark.xfail'],
  ['pkg/test_a.py', '    pytest.skip("x")'],
  ['pkg/test_a.py', '@unittest.skipIf(True, "x")'],
  ['pkg/test_a.py', '        self.skipTest("x")'],
  ['pkg/a_test.go', '\tt.Skip()'],
  ['pkg/a_test.go', '\tt.Skipf("%s", x)'],
  ['pkg/a_test.go', '\tt.SkipNow()'],
  ['src/ATest.cs', '    [Ignore("x")]'],
  ['src/ATest.cs', '    [Fact(Skip = "x")]'],
  ['spec/a_spec.rb', '    skip "later"'],
  ['spec/a_spec.rb', '    pending'],
  ['spec/a_spec.rb', "  xit 'adds' do"],
  ['spec/a_spec.rb', "xdescribe 'x' do"],
  ['spec/a_spec.rb', "  xcontext 'x' do"],
  ['spec/a_spec.rb', "  it 'adds', skip: true do"],
  ['src/a.test.ts', "test.fixme('a', async () => {});"],
  ['src/a.test.ts', "it.only('a', () => {});"],
  ['src/a.test.ts', "it.only.each([1])('a', () => {});"],
  ['src/a.test.ts', "  fit('a', () => {});"],
  ['src/a.test.ts', "fdescribe('a', () => {});"],
  ['src/ATest.cs', '    [Theory(DisplayName = "x", Skip = Reason)]'],
  ['tests/run.sh', '  t.Skip()'],
])
  assert.deepEqual(flagsOf(change(path, { added: [line] })), [`test-skip ${path}`], `${path}: ${line}`);

// An assertion removed in each language.
for (const [path, line] of [
  ['src/ATest.java', '    assertEquals(1, a);'],
  ['src/ATest.java', '    assertThat(a).isEqualTo(1);'],
  ['src/ATest.java', '    assertThrows(E.class, () -> a());'],
  ['src/ATest.java', '    verify(mock).send();'],
  ['src/ATest.kt', '    a shouldBe 1'],
  ['pkg/test_a.py', '    assert x == 1'],
  ['pkg/test_a.py', '        self.assertEqual(a, 1)'],
  ['pkg/test_a.py', '    with pytest.raises(ValueError):'],
  ['pkg/a_test.go', '\t\tt.Errorf("got %d", a)'],
  ['pkg/a_test.go', '\t\tt.Fatal(err)'],
  ['pkg/a_test.go', '\trequire.NoError(t, err)'],
  ['pkg/a_test.go', '\tassert.Equal(t, 1, a)'],
  ['src/ATest.cs', '    Assert.Equal(1, a);'],
  ['src/ATest.cs', '    Assert.Throws<ArgumentException>(() => A());'],
  ['src/ATest.cs', '    a.Should().Be(1);'],
  ['spec/a_spec.rb', '    expect(a).to eq(1)'],
  ['test/a_test.rb', '    assert_equal 1, a'],
  ['test/a_test.rb', '    refute_nil a'],
  ['spec/a_spec.rb', '    a.must_equal 1'],
  ['pkg/test_a.py', '    expect(page.get_by_role("heading")).to_be_visible()'],
  ['pkg/test_a.py', '    assert_frame_equal(a, b)'],
  ['pkg/test_a.py', '    mock.assert_called_once()'],
  ['src/a.test.js', '  t.is(a, 1);'],
  ['src/a.test.js', '  t.equal(a, 1);'],
  ['src/a.test.js', '  t.ok(a);'],
  ['src/a.test.js', '  t.strictSame(a, b);'],
  ['src/ATest.java', '        .andExpect(status().isOk());'],
  ['src/ATest.java', '    verifyNoMoreInteractions(mock);'],
  ['src/ATest.cs', '    mock.Verify(m => m.Send(), Times.Once);'],
  ['src/ATest.cs', '    a.ShouldBe(1);'],
  ['src/ATest.kt', '    expect(1) { a }'],
  ['pkg/a_test.go', '\tExpect(a).To(Equal(1))'],
  ['pkg/a_test.go', '\ts.Equal(1, a)'],
  ['pkg/a_test.go', '\ts.Require().NoError(err)'],
  ['pkg/a_test.go', '\ts.ErrorIs(err, ErrX)'],
  ['pkg/a_test.go', '\ts.JSONEq(want, got)'],
  ['src/ATest.kt', '    a.shouldBeNull()'],
  ['src/ATest.kt', '    a shouldNotBe 1'],
  ['tests/run.sh', '  assertEquals 1 "$a"; assertTrue(x)'],
]) {
  assert.deepEqual(flagsOf(change(path, { removed: [line] })), [`test-assertions-removed ${path}`], `${path}: ${line}`);
  assert.deepEqual(flagsOf(change(path, { removed: [line], added: [line] })), [], `${path} keeps: ${line}`);
}

// An assertion that changes to another of its family is kept, and a JUnit method named like a Kotest one is not an assertion.
for (const [path, removed, added] of [
  ['pkg/a_test.go', '\ts.Error(err)', '\ts.ErrorIs(err, ErrX)'],
  ['pkg/a_test.go', '\ts.Equal(1, a)', '\ts.EqualValues(1, a)'],
  ['src/ATest.java', '        .andExpect(status().isOk());', '        .andExpectAll(status().isOk());'],
  ['src/ATest.kt', '    a shouldBe null', '    a.shouldBeNull()'],
  ['src/ATest.java', '  void shouldBeEmpty() {', '  void startsEmpty() {'],
])
  assert.deepEqual(
    flagsOf(change(path, { removed: [removed], added: [added] })),
    [],
    `${path}: ${removed} -> ${added}`,
  );

// The patterns of one language do not flag another, and ordinary words are not skips or assertions.
for (const [path, line] of [
  ['pkg/test_a.py', '    skipped = 1'],
  ['pkg/test_a.py', '    skip = True'],
  ['src/ATest.java', '  void ignore() {}'],
  ['src/ATest.java', '  pending();'],
  ['pkg/a_test.go', '\tpending := 1'],
  ['spec/a_spec.rb', '    skip = false'],
  ['spec/a_spec.rb', '    order.pending'],
  ['spec/a_spec.rb', '    order = create(:order, :pending)'],
  ['spec/a_spec.rb', "  it 'runs', skip: false do"],
  ['spec/a_spec.rb', '  # skip nothing'],
  ['src/ATest.cs', '    var q = new Query { Skip = 10 };'],
  ['src/ATest.cs', '    var x = items.Skip(1);'],
  ['src/ATest.cs', '    var q = new Query { Skip = pageSize, Take = 5 };'],
  ['src/a.test.js', '  model.fit(data);'],
])
  assert.deepEqual(flagsOf(change(path, { added: [line] })), [], `${path}: ${line}`);
assert.deepEqual(flagsOf(change('pkg/test_a.py', { removed: ['    # assert nothing here'] })), []);

assert.equal(isTestPath('src\\ATest.java'), true);
assert.equal(isTestPath('src/Latest.java'), false);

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

// The project's declaration only adds paths: a path already flagged stays flagged, each flag once, under either spelling and any case.
const guards = parseProjectGuards(
  '\uFEFF{"schemaVersion":1,"ciPaths":["Pipelines\\\\**",".github/**"],"qualityPaths":["tooling/**","config/lint.toml"]}',
);
assert.deepEqual(
  gateTamperFlags(
    ['pipelines\\a.yml', '.github/workflows/q.yml', 'tooling/quality/a.json', 'config/LINT.toml', 'src/a.mjs'].map(
      (path) => change(path),
    ),
    guards,
  ).map(({ flag, path }) => `${flag} ${path}`),
  [
    'workflow pipelines/a.yml',
    'workflow .github/workflows/q.yml',
    'quality tooling/quality/a.json',
    'quality config/LINT.toml',
  ],
);
// The declaration itself is a quality file in either state directory, whatever it says.
for (const path of ['.factory/project-guards.json', '.isswf\\Project-Guards.json'])
  assert.deepEqual(flagsOf(change(path, { deleted: true })), [`quality ${path.replaceAll('\\', '/')}`], path);
const empty = { ciPaths: [], qualityPaths: [], lockedInstalls: [] };
assert.deepEqual(parseProjectGuards(undefined), empty);
assert.deepEqual(parseProjectGuards('{"schemaVersion":1}'), empty);
// A declaration of locked installs is part of the same file: the merge gates read the paths next to it and refuse a command they cannot run.
const locked = parseProjectGuards(
  '{"schemaVersion":1,"ciPaths":["pipelines/**"],"lockedInstalls":["poetry install --no-root --sync","./gradlew dependencies"]}',
);
assert.deepEqual(locked.lockedInstalls, ['poetry install --no-root --sync', './gradlew dependencies']);
assert.deepEqual(
  gateTamperFlags([change('pipelines/a.yml')], locked).map(({ flag, path }) => `${flag} ${path}`),
  ['workflow pipelines/a.yml'],
);
for (const [source, reason] of [
  ['', /not valid JSON/u],
  ['{', /not valid JSON/u],
  ['null', /schemaVersion/u],
  ['[]', /schemaVersion/u],
  ['{"schemaVersion":2}', /schemaVersion/u],
  ['{"schemaVersion":"1"}', /schemaVersion/u],
  ['{"schemaVersion":1,"ciPath":["a"]}', /unknown key "ciPath"/u],
  ['{"schemaVersion":1,"__proto__":{}}', /unknown key "__proto__"/u],
  ['{"schemaVersion":1,"ciPaths":"a/**"}', /"ciPaths" must be/u],
  ['{"schemaVersion":1,"ciPaths":null}', /"ciPaths" must be/u],
  ['{"schemaVersion":1,"qualityPaths":[" "]}', /"qualityPaths" must be/u],
  ['{"schemaVersion":1,"qualityPaths":[1]}', /"qualityPaths" must be/u],
  ['{"schemaVersion":1,"lockedInstalls":"uv sync"}', /"lockedInstalls" must be/u],
  ['{"schemaVersion":1,"lockedInstalls":[1]}', /"lockedInstalls" must be/u],
  ...[
    '',
    'uv  sync',
    'uv sync\n',
    "uv sync 'a'",
    'uv sync; x',
    'uv sync | x',
    'uv sync $A',
    'uv sync `x`',
    'uv sync *',
    'uv sync a\\b',
    'uv sync %A%',
    'uv sync ~/a',
  ].map((command) => [JSON.stringify({ schemaVersion: 1, lockedInstalls: [command] }), /plain words/u]),
  ['{"schemaVersion":1,"lockedInstalls":["A=1 uv sync"]}', /environment assignment/u],
  ...[
    'sudo uv sync',
    'env uv sync',
    'command uv sync',
    'exec uv sync',
    'nohup uv sync',
    'nice uv sync',
    'xargs uv sync',
    'timeout 5 uv sync',
    'cmd /c uv sync',
    'time uv sync',
  ].map((command) => [JSON.stringify({ schemaVersion: 1, lockedInstalls: [command] }), /wrapper prefix/u]),
])
  assert.throws(
    () => parseProjectGuards(source),
    (error) => error.code === 'project-guards-invalid' && reason.test(error.detail),
    source,
  );

// The flags are read from the committed text, whatever the user's external diff tool, color and text conversion do to a patch.
{
  const repo = mkdtempSync(join(tmpdir(), 'isswf-gate-tamper-'));
  process.on('exit', () => rmSync(repo, { recursive: true, force: true }));
  initRepository(repo, ['-b', 'main']);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
  const commit = (body) => {
    writeFileSync(join(repo, 'a.test.js'), body);
    git('add', '-A');
    git('-c', 'user.name=T', '-c', 'user.email=t@example.invalid', 'commit', '-qm', 'x');
    return git('rev-parse', 'HEAD').trim();
  };
  const base = commit("test('a', () => {\n  assert.equal(1, 1);\n});\n");
  const head = commit("test.skip('a', () => {\n});\n");
  const flags = () => {
    const { changes } = judgedChanges({ git: (args) => git(...args), head, into: base, stateDir: '.isswf' });
    return gateTamperFlags(changes).map(({ flag }) => flag);
  };
  const expected = ['test-assertions-removed', 'test-skip'];
  assert.deepEqual(flags().sort(), expected);
  git('config', 'color.ui', 'always');
  assert.deepEqual(flags().sort(), expected, 'color.ui always');
  git('config', '--unset', 'color.ui');
  git('config', 'diff.external', 'true');
  assert.deepEqual(flags().sort(), expected, 'an external diff tool');
  git('config', '--unset', 'diff.external');
  writeFileSync(join(repo, '.git', 'info', 'attributes'), '*.js diff=blank\n');
  git('config', 'diff.blank.textconv', 'true');
  assert.deepEqual(flags().sort(), expected, 'a textconv attribute');
  writeFileSync(join(repo, '.git', 'info', 'attributes'), '*.js -diff\n');
  assert.deepEqual(flags().sort(), expected, 'a -diff attribute');
}

console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
