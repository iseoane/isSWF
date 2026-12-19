// The gate-tamper check: from a diff's paths and content alone, whether a change touches the checks that judge it or weakens a test.
// No Node imports. `isswf-integrate` refuses a flagged job without a review that names each flag or an operator approval; a risk floor
// (I0108 J015) can read the same flags. Paths are matched in lower case with `/` separators, so a Windows or case-insensitive spelling is flagged too.

const CHECK_TOOLS = [
  /^tools\/check-[^/]+\.mjs$/u,
  /^tools\/[^/]*guard[^/]*\.mjs$/u,
  /^tools\/isswf-(?:verify|verification|integration-gate|record-check|review-checks|flow|integrate|delivery|acceptance|handoff|gate-tamper)[^/]*\.mjs$/u,
];
const QUALITY_FILES = [/^\.factory\/verification\.json$/u];
const HOOKS = [/^\.githooks\//u, /^hooks\/hooks\.json$/u, /^\.claude\/(?:settings(?:\.local)?\.json|hooks\/)/u];
const TEST_PATH = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const SKIPS = [
  /\b(?:it|test|describe|suite)\.(?:skip|todo)\b/u,
  /\b(?:xit|xtest|xdescribe)\s*\(/u,
  /\.skip\s*\(/u,
  /\b(?:skip|todo)\s*:\s*(?!false\b)\S/u,
];
const ASSERTION = /\b(?:assert(?:\.[a-z]\w*)?|expect)\s*\(/u;

const normal = (path) => path.replaceAll('\\', '/').replace(/^\.\//u, '');
const countOf = (lines, pattern) => lines.filter((line) => pattern.test(line)).length;

/** Whether `path` is a test file: below a `test`, `tests` or `__tests__` directory, or named `*.test.*` or `*.spec.*`. */
export const isTestPath = (path) => TEST_PATH.test(normal(path).toLowerCase());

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

/**
 * The flags of a change set: `[{ flag, path }]`, in change order. `changes` is `[{ path, deleted, added, removed }]`, `added` and `removed` the content
 * lines (only a test's are read). Flags: `workflow`, `quality`, `check-tool`, `hook`, and for a test `test-deleted`, `test-skip` (an added skip or todo)
 * and `test-assertions-removed` (more assertion calls removed than added back).
 */
export function gateTamperFlags(changes) {
  const flags = [];
  for (const change of changes) {
    const path = normal(change.path),
      lower = path.toLowerCase();
    const flag = (name) => flags.push({ flag: name, path });
    if (lower.startsWith('.github/workflows/')) flag('workflow');
    if (lower.startsWith('tooling/quality/') || QUALITY_FILES.some((pattern) => pattern.test(lower))) flag('quality');
    if (CHECK_TOOLS.some((pattern) => pattern.test(lower))) flag('check-tool');
    if (HOOKS.some((pattern) => pattern.test(lower))) flag('hook');
    if (!TEST_PATH.test(lower)) continue;
    if (change.deleted) {
      flag('test-deleted');
      continue;
    }
    if (change.added.some((line) => SKIPS.some((pattern) => pattern.test(line)))) flag('test-skip');
    if (countOf(change.removed, ASSERTION) > countOf(change.added, ASSERTION)) flag('test-assertions-removed');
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
