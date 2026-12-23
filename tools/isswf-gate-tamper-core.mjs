// The gate-tamper check: from a diff's paths and content alone, whether a change touches the checks that judge it or weakens a test.
// No Node imports. `isswf-integrate` refuses a flagged job without a review that names each flag or an operator approval; a risk floor
// (I0108 J015) can read the same flags. Paths are matched in lower case with `/` separators, so a Windows or case-insensitive spelling is flagged too;
// only the Java, Kotlin and C# test names are matched in their own case. A project adds CI and quality paths in `<state>/project-guards.json`.

import { stripPrefixes } from './isswf-command-core.mjs';
import { matchPersonPaths } from './isswf-person-paths-core.mjs';

const CHECK_TOOLS = [
  /^tools\/check-[^/]+\.mjs$/u,
  /^tools\/[^/]*guard[^/]*\.mjs$/u,
  /^tools\/isswf-(?:verify|verification|integration-gate|record-check|review-checks|flow|integrate|delivery|acceptance|handoff|gate-tamper)[^/]*\.mjs$/u,
];
const QUALITY_FILES = [/^\.(?:factory|isswf)\/(?:verification|project-guards)\.json$/u];
const WORKFLOWS = [
  /^\.(?:github\/(?:workflows|actions)|circleci|azure-pipelines|buildkite|woodpecker)\//u,
  /^(?:\.gitlab-ci\.yml|bitbucket-pipelines\.yml|\.travis\.yml|\.drone\.yml|\.woodpecker\.yml|appveyor\.yml)$/u,
  /(?:^|\/)(?:jenkinsfile|azure-pipelines\.ya?ml)$/u,
];
const HOOKS = [/^\.githooks\//u, /^hooks\/hooks\.json$/u, /^\.claude\/(?:settings(?:\.local)?\.json|hooks\/)/u];

// Test paths told apart without capitals, matched in lower case.
const TEST_PATH =
  /(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.(?!(?:md|json|ya?ml|txt|lock)$)[a-z]\w*$|(?:^|\/)(?:test_[^/]*|tests)\.py$|_test\.(?:py|go|rb)$|_spec\.rb$|(?:^|\/)(?:conftest\.py|pytest\.ini|\.mocharc[^/]*|(?:jest|vitest|playwright|karma)\.conf(?:ig)?\.[^/]+)$/u;
// Java, Kotlin and C# name tests by a capitalized word, so these are matched in the path's own case: `Latest.java` is not a test.
const CAPITAL_TEST_PATHS = [
  { extensions: ['java', 'kt', 'kts'], name: /(?:(?:Tests?|IT)|(?:^|\/)Test[A-Z][^/]*)\.[^./]+$/u },
  { extensions: ['cs'], name: /(?:Tests?|UnitTest\d+)\.[^./]+$/u },
];

// What counts as a skipped test and as an assertion, by language. A pattern of one language is not read in another's files.
const JS = {
  extensions: ['js', 'cjs', 'mjs', 'jsx', 'ts', 'cts', 'mts', 'tsx'],
  skips: [
    /\b(?:it|test|describe|suite)\.(?:skip|todo)\b/u,
    /\b(?:xit|xtest|xdescribe)\s*\(/u,
    /\.(?:skip|fixme|only)(?:\.each)?\s*[(`]/u,
    // With its title, because `fit(` alone is also an ordinary call.
    /(?<![.\w])(?:fit|fdescribe)\s*\(\s*['"`]/u,
    /\b(?:skip|todo)\s*:\s*(?!false\b)\S/u,
  ],
  assertions: [
    /\b(?:assert(?:\.[a-z]\w*)?|expect)\s*\(/u,
    /\bt\.(?:is|not|deepEqual|notDeepEqual|like|true|false|truthy|falsy|throws|throwsAsync|notThrows|notThrowsAsync|regex|notRegex|snapshot|equal|notEqual|ok|notOk|same|notSame|strictSame|strictNotSame|match|notMatch|error|rejects|resolves)\s*\(/u,
  ],
};
const PYTHON = {
  extensions: ['py'],
  skips: [
    /\bpytest\.mark\.(?:skip|skipif|xfail)\b/u,
    /\bpytest\.(?:skip|xfail)\s*\(/u,
    /@(?:unittest\.)?(?:skip(?:If|Unless)?|expectedFailure)\b/u,
    /\bself\.skipTest\s*\(/u,
  ],
  assertions: [/\bself\.assert\w*\s*\(/u, /\bassert_\w+\s*\(/u, /\bexpect\s*\(/u, /\bpytest\.(?:raises|warns)\s*\(/u],
  // The `assert` statement is a bare word, so only a Python file is read for it.
  statements: [/(?:^|[;:])\s*assert\b\s*(?![\s=.:,)])/u],
};
const GO = {
  extensions: ['go'],
  skips: [/\bt\.(?:Skip|Skipf|SkipNow)\s*\(/u],
  assertions: [
    /\bt\.(?:Error|Errorf|Fatal|Fatalf|Fail|FailNow)\s*\(/u,
    /\b(?:assert|require)\.[A-Z]\w*\s*\(/u,
    /\b(?:s|suite)\.(?:(?:Not?)?(?:Equal|Error|Nil|Contains|Empty)\w*|True|False|Len|ElementsMatch|JSONEq|Require)\s*\(/u,
    /\b[Ee]xpect\s*\(/u,
  ],
};
const JVM = {
  extensions: ['java', 'kt', 'kts'],
  skips: [/@(?:Disabled(?:On\w+|If\w*)?|Ignore)\b/u, /\bAssumptions\./u, /\bassume(?:True|False|That)\s*\(/u],
  assertions: [
    /\bassert\w*\s*[(<{]/u,
    /\bverify(?:NoInteractions|NoMoreInteractions)?\s*[({]/u,
    /(?:\.andExpect\w*|\bexpect)\s*\(/u,
    // `shouldBeNull` counts as a call on a value or an infix, because JUnit methods are often named `shouldBeEmpty()`.
    /\bshould(?:Not)?Be\b|\.should(?:Not)?Be[A-Z]\w*|\bshould(?:Not)?Be[A-Z]\w*\s+[^\s({]/u,
  ],
};
const CSHARP = {
  extensions: ['cs'],
  // Only in a test attribute or with a text: `Skip = pageSize` is a paging value.
  skips: [
    /\[\s*Ignore\b/u,
    /\b(?:Fact|Theory)\w*\s*\(.*\bSkip\s*=/u,
    /\bSkip\s*=\s*[$@]*"/u,
    /\bAssert\.(?:Ignore|Inconclusive)\s*\(/u,
  ],
  assertions: [/Assert\.(?!Ignore\b|Inconclusive\b)\w+\s*(?:<[^()]*>)?\s*\(/u, /\.(?:Should\w*|Verify)\s*\(/u],
};
const RUBY = {
  extensions: ['rb'],
  skips: [
    /^\s*(?:skip|pending)\b(?!\s*(?:=|\.|:))/u,
    /(?:^\s*|\.)(?:xit|xdescribe|xcontext)\b/u,
    // Only on an example or group line: `create(:order, :pending)` names a trait.
    /^\s*(?:RSpec\.)?(?:it|describe|context|specify)\b.*(?:,\s*:(?:skip|pending)\b|\b(?:skip|pending):\s*(?!false\b|nil\b)\S)/u,
  ],
  assertions: [
    /\bexpect\s*[({]/u,
    /\bis_expected\b/u,
    /\b(?:assert|refute)(?:_\w+)?[\s(](?!\s*=)/u,
    /\b(?:must|wont)_\w+/u,
  ],
};
const LANGUAGES = [JS, PYTHON, GO, JVM, CSHARP, RUBY];
// A test of any other extension is read with the call shapes that mean the same in every language.
const ANY = {
  skips: [JS, PYTHON, GO, JVM].flatMap(({ skips }) => skips),
  assertions: [JS, PYTHON, GO, JVM].flatMap(({ assertions }) => assertions),
};

const normal = (path) => path.replaceAll('\\', '/').replace(/^\.\//u, '');
const extensionOf = (path) => /\.([^./]+)$/u.exec(path)?.[1].toLowerCase();
const matches = (line, patterns) => patterns.some((pattern) => pattern.test(line));
const countOf = (lines, patterns) => lines.filter((line) => matches(line, patterns)).length;

/** Whether `path` is a test file: below a `test`, `tests`, `spec` or `__tests__` directory, or named as its language names tests. */
export function isTestPath(path) {
  const slashed = normal(path);
  if (TEST_PATH.test(slashed.toLowerCase())) return true;
  const extension = extensionOf(slashed);
  return CAPITAL_TEST_PATHS.some(({ extensions, name }) => extensions.includes(extension) && name.test(slashed));
}

/** The added and removed lines of one file's unified diff, without the `---`/`+++` headers. */
export function patchLines(patch) {
  const added = [],
    removed = [];
  let inHunk = false;
  for (const line of patch.split(/\r?\n/u)) {
    if (line.startsWith('diff ')) inHunk = false;
    else if (line.startsWith('@@')) inHunk = true;
    else if (inHunk && line.startsWith('+')) added.push(line.slice(1));
    else if (inHunk && line.startsWith('-')) removed.push(line.slice(1));
  }
  return { added, removed };
}

export const PROJECT_GUARDS_FILE = 'project-guards.json';
const GUARD_LISTS = ['ciPaths', 'qualityPaths', 'lockedInstalls'];
const NO_GUARDS = { ciPaths: [], qualityPaths: [], lockedInstalls: [] };
// Words that every shell and a process started without one read alike, on Linux and Windows.
const PLAIN_COMMAND = /^[\w@./:=+,-]+(?: [\w@./:=+,-]+)*$/u;

// Why a locked install cannot be run and compared as written, or undefined when it can.
function commandFault(command) {
  if (!PLAIN_COMMAND.test(command))
    return 'must be plain words separated by single spaces (letters, digits and _ @ . / : = + , -), with no shell operator, quote, expansion or redirection';
  const words = command.split(' ');
  if (/^[A-Za-z_]\w*\+?=/u.test(words[0])) return 'must not start with an environment assignment';
  if (words[0] === 'time' || stripPrefixes(words) !== words) return 'must not start with a wrapper prefix';
  return undefined;
}

/**
 * The `{ ciPaths, qualityPaths, lockedInstalls }` a project declares; all empty when there is no file (`source` undefined). A file that does not parse
 * or breaks the schema throws code `project-guards-invalid` with the reason in `detail`, so it is never read as absent.
 */
export function parseProjectGuards(source) {
  if (source === undefined) return NO_GUARDS;
  const invalid = (detail) =>
    Object.assign(new Error(`${PROJECT_GUARDS_FILE}: ${detail}`), { code: 'project-guards-invalid', detail });
  let record;
  try {
    record = JSON.parse(source.replace(/^\uFEFF/u, ''));
  } catch {
    throw invalid('the file is not valid JSON');
  }
  if (record?.schemaVersion !== 1) throw invalid('"schemaVersion" must be 1');
  const unknown = Object.keys(record).find((key) => key !== 'schemaVersion' && !GUARD_LISTS.includes(key));
  if (unknown !== undefined) throw invalid(`unknown key "${unknown}"`);
  const guards = Object.fromEntries(
    GUARD_LISTS.map((key) => {
      const list = Object.hasOwn(record, key) ? record[key] : [];
      const blankAllowed = key === 'lockedInstalls';
      if (
        !Array.isArray(list) ||
        !list.every((entry) => typeof entry === 'string' && (blankAllowed || entry.trim() !== ''))
      )
        throw invalid(`"${key}" must be an array of ${blankAllowed ? '' : 'non-empty '}strings`);
      return [key, list];
    }),
  );
  for (const command of guards.lockedInstalls) {
    const fault = commandFault(command);
    if (fault) throw invalid(`"lockedInstalls" entry ${JSON.stringify(command)} ${fault}`);
  }
  return guards;
}

/**
 * The flags of a change set: `[{ flag, path }]`, in change order. `changes` is `[{ path, deleted, added, removed }]`, `added` and `removed` the content
 * lines (only a test's are read). Flags: `workflow`, `quality`, `check-tool`, `hook`, and for a test `test-deleted`, `test-skip` (an added line that skips tests)
 * and `test-assertions-removed` (more assertion calls removed than added back). `guards` are the project's declared paths, which only add flags.
 */
export function gateTamperFlags(changes, { ciPaths = [], qualityPaths = [] } = {}) {
  const declared = (path, globs) => matchPersonPaths([path], globs).length > 0;
  const flags = [];
  for (const change of changes) {
    const path = normal(change.path),
      lower = path.toLowerCase();
    const flag = (name) => flags.push({ flag: name, path });
    if (matches(lower, WORKFLOWS) || declared(path, ciPaths)) flag('workflow');
    if (lower.startsWith('tooling/quality/') || matches(lower, QUALITY_FILES) || declared(path, qualityPaths))
      flag('quality');
    if (matches(lower, CHECK_TOOLS)) flag('check-tool');
    if (matches(lower, HOOKS)) flag('hook');
    if (!isTestPath(path)) continue;
    if (change.deleted) {
      flag('test-deleted');
      continue;
    }
    const extension = extensionOf(path);
    const { skips, assertions, statements = [] } = LANGUAGES.find((item) => item.extensions.includes(extension)) ?? ANY;
    const asserting = [...assertions, ...statements];
    if (change.added.some((line) => matches(line, skips))) flag('test-skip');
    if (countOf(change.removed, asserting) > countOf(change.added, asserting)) flag('test-assertions-removed');
  }
  return flags;
}

const AGGREGATE_PASS = /^[-*]\s+Aggregate verdict\b[^:]*:\s*pass\s*$/imu;

/**
 * The distinct flags of `flags` that no review of `reviews` (record texts) names. A review names a flag with the token `gate-tamper:<flag>`, in any case
 * and with no word character or `-` glued to its left, and only a review whose aggregate verdict line says `pass` names one.
 */
export function unnamedFlags(flags, reviews) {
  const passing = reviews.filter((text) => AGGREGATE_PASS.test(text));
  return [...new Set(flags.map(({ flag }) => flag))].filter(
    (flag) => !passing.some((text) => new RegExp(`(?<![\\w-])gate-tamper:${flag}(?![\\w-])`, 'iu').test(text)),
  );
}
