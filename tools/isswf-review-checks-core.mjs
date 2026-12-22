// No Node imports: these are text helpers over a review record and a brief, like tools/isswf-handoff-core.mjs.
// tools/isswf-review-prepare.mjs reads the files, runs the selected commands and writes the block.

// A review record's field line, at any indentation, and the top-level bullet that starts the next field.
const FIELD = /^[ \t]*-[ \t]+(?:Convergence advice|Required corrections or unresolved questions):/u;
const NEXT_FIELD = /^-[ \t]/u;
const CHECK_FIELD = /^[ \t]*(?:[-*][ \t]+)?Checks and expected evidence:/u;
const BACKTICK = /`([^`\n]+)`/gu;
// Quotes, pipes, redirects and the other shell syntax make a command ineligible: these helpers never parse a shell.
const SHELL_SYNTAX = /["'|&;<>`$*?()[\]{}\\!~^]/u;
// Only these programs run; a listed command for another one is recorded as `not-eligible`.
const ELIGIBLE = new Set(['node', 'git']);
// A span's first word is a bare program name (`node`, `git`, `npm`). Finding IDs (`F1`), error codes (`not-in-brief`) and paths (`tools/x.mjs`) fall outside it.
const PROGRAM = /^[a-z][a-z0-9]*$/u;
const RANGE_CHECK = 'git diff --check';
// The stamp store's answer for the candidate, as the skip reason of the job-tier verify command: it never runs from the preparation.
export const JOB_TIER_REASONS = {
  stamped: 'job-tier-stamped',
  unstamped: 'job-tier-not-stamped',
  unreadable: 'job-tier-stamp-unreadable',
};
const PLACEHOLDER = /<[A-Za-z][A-Za-z0-9-]*>/gu;
const VERIFY_SCRIPT = /(?:^|\/)tools\/isswf-verify\.mjs$/u;

const normalize = (value) => value.trim().replace(/\s+/gu, ' ');

/** The backticked commands a review record names in its convergence advice and required-corrections fields, normalized. */
function recordCommands(text) {
  const lines = String(text).split(/\r?\n/u);
  const commands = [];
  for (let start = 0; start < lines.length; start++) {
    if (!FIELD.test(lines[start])) continue;
    for (let i = start; i < lines.length && (i === start || !NEXT_FIELD.test(lines[i])); i++) {
      for (const match of lines[i].matchAll(BACKTICK)) {
        const command = normalize(match[1]);
        if (PROGRAM.test(command.split(' ')[0])) commands.push(command);
      }
    }
  }
  return commands;
}

/**
 * Every backticked span of the brief's `Checks and expected evidence:` field, normalized: the label's own line and the indented lines
 * under it, so nested bullets count. A span names a check when it holds a space or is a bare program name; a lone path or code is not one.
 */
export function briefChecks(text) {
  const lines = String(text).split(/\r?\n/u);
  const start = lines.findIndex((line) => CHECK_FIELD.test(line));
  if (start < 0) return [];
  const commands = [];
  for (let i = start; i < lines.length && (i === start || lines[i].trim() === '' || /^[ \t]/u.test(lines[i])); i++) {
    for (const match of lines[i].matchAll(BACKTICK)) {
      const command = normalize(match[1]);
      if (command.includes(' ') || PROGRAM.test(command)) commands.push(command);
    }
  }
  return commands;
}

/** Whether a command is `node <path>/tools/isswf-verify.mjs ... --tier job`, with `/` or `\\` separators and `<placeholder>` words, and no other shell syntax. */
function isJobTierVerify(command) {
  const plain = command.replace(PLACEHOLDER, 'x').replaceAll('\\', '/');
  if (SHELL_SYNTAX.test(plain)) return false;
  const [program, script, ...args] = plain.split(' ');
  return (
    program === 'node' &&
    VERIFY_SCRIPT.test(script ?? '') &&
    (args.includes('--tier=job') || args.some((arg, i) => arg === '--tier' && args[i + 1] === 'job'))
  );
}

/** The argument list a command splits into without a shell, or undefined when it holds shell syntax or is not `node` or `git`. */
function commandArgv(command) {
  if (SHELL_SYNTAX.test(command)) return undefined;
  const argv = command.split(' ').filter(Boolean);
  return argv.length > 0 && ELIGIBLE.has(argv[0]) ? argv : undefined;
}

/**
 * The checks to run: every command the brief lists, then the prior records' commands the brief does not list. Each has its argument
 * list when it is listed and eligible, `covers: 'range'` for the bare `git diff --check` (the range check's result stands for it),
 * `jobTier: true` for the job-tier verify command (the caller states the stamp store's answer as its skip reason), or a
 * skip reason (`not-in-brief` or `not-eligible`, which includes a placeholder such as `<worktree>`). A command repeated appears once, in the order first named.
 */
export function selectChecks({ brief, records }) {
  const listed = briefChecks(brief);
  const allowed = new Set(listed);
  const seen = new Set();
  const selected = [];
  for (const command of [...listed, ...records.flatMap(recordCommands)]) {
    if (seen.has(command)) continue;
    seen.add(command);
    if (!allowed.has(command)) {
      selected.push({ command, reason: 'not-in-brief' });
      continue;
    }
    if (command === RANGE_CHECK) {
      selected.push({ command, covers: 'range' });
      continue;
    }
    if (isJobTierVerify(command)) {
      selected.push({ command, jobTier: true });
      continue;
    }
    const argv = commandArgv(command);
    selected.push(argv === undefined ? { command, reason: 'not-eligible' } : { command, argv });
  }
  return selected;
}

const PAIR_LABEL = /^[ \t]*(?:[-*][ \t]+)?Required red\/green commit pairs\b[^:\n]*:/u;
// One pair per line: `RED <sha> GREEN <sha> \`<command>\``, the form the attempt template states.
const PAIR_LINE =
  /^(?:[-*][ \t]+)?RED[ \t]+([0-9a-f]{7,40})[ \t]+GREEN[ \t]+([0-9a-f]{7,40})[ \t]+`([^`\n]+)`[ \t]*\.?$/u;
const MENTIONS_PAIR = /\b(?:RED|GREEN)\b/u;
// Only a test file under `tests/` replays: forward-slash segments of plain names (no `.` or `..`, no drive or absolute path) and plain arguments.
const REPLAY_COMMAND =
  /^node tests(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+\.mjs(?: (?:\.|[A-Za-z0-9_=-][A-Za-z0-9_.=-]*))*$/u;

/** The label's own value and each indented line under it, trimmed. */
export function pairLines(text) {
  const lines = String(text).split(/\r?\n/u);
  const start = lines.findIndex((line) => PAIR_LABEL.test(line));
  if (start < 0) return [];
  const segments = [lines[start].replace(PAIR_LABEL, '')];
  for (let i = start + 1; i < lines.length && /^[ \t]+\S/u.test(lines[i]); i++) segments.push(lines[i]);
  return segments.map((segment) => segment.trim()).filter(Boolean);
}

/**
 * What the attempts' red/green fields ask to replay, in reading order: `{ attempt, red, green, command }` per line in the template form
 * (the commits as written, abbreviated or full, for the caller to resolve) and `{ attempt, reason: 'unreadable', line }` per line that
 * names RED or GREEN in another form. Each pair keeps the command of its own line; no line borrows another's.
 * @param {{ id: string, text: string }[]} attempts
 */
export function replayRequests(attempts) {
  const entries = [];
  for (const { id, text } of attempts) {
    for (const line of pairLines(text)) {
      const match = PAIR_LINE.exec(line);
      if (match) entries.push({ attempt: id, red: match[1], green: match[2], command: normalize(match[3]) });
      else if (MENTIONS_PAIR.test(line)) entries.push({ attempt: id, reason: 'unreadable', line });
    }
  }
  return entries;
}

/** The argument list of a replayable command (`node tests/<file>.mjs` with plain arguments), or undefined. */
export const replayCommand = (command) => (REPLAY_COMMAND.test(command) ? command.split(' ') : undefined);

/**
 * The outcome of one replay run. Only a process that ends with a failed assertion is an `assertion-failure`; a timeout, a signal, a spawn
 * or worktree error, a locked install that is missing or whose lockfile differs, and any other failure of a RED run is `infrastructure` with its reason, because none of them shows the test's assertion.
 */
export function classifyReplay(check, role) {
  if (['worktree-fault', 'deps-missing', 'deps-lock-differs'].includes(check.error))
    return { outcome: 'infrastructure', reason: check.error, ...(check.detail && { detail: check.detail }) };
  if (check.error) return { outcome: 'infrastructure', reason: 'spawn-error' };
  if (check.timedOut) return { outcome: 'infrastructure', reason: 'timeout' };
  if (check.signal) return { outcome: 'infrastructure', reason: 'signal' };
  if (check.exitCode === 0) return { outcome: 'passed' };
  if (check.exitCode === 1 && check.stderr.tail.includes('ERR_ASSERTION')) return { outcome: 'assertion-failure' };
  return role === 'red' ? { outcome: 'infrastructure', reason: 'not-assertion-failure' } : { outcome: 'failed' };
}

// A package the check imports is absent from the checkout. Node words a missing package as `Cannot find package 'name'` (ESM) or
// `Cannot find module 'name'` (CommonJS); a missing file is `Cannot find module` with a path or URL, which is a defect of the candidate.
const MISSING_PACKAGE = /Cannot find package '|Cannot find module '(?![./\\]|[A-Za-z]:)/u;

/**
 * Why a failed named check shows nothing about the candidate, or undefined when it ran to its own result: a check that exits nonzero
 * with a missing-package error in its output stopped before it tested anything.
 */
export function notObservedReason(check) {
  if (check.exitCode === 0 || check.timedOut || check.error) return undefined;
  return MISSING_PACKAGE.test(`${check.stderr?.tail ?? ''}\n${check.stdout?.tail ?? ''}`)
    ? 'missing-module'
    : undefined;
}
