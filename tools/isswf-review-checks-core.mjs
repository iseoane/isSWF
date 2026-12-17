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

const normalize = value => value.trim().replace(/\s+/gu, ' ');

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

/** The backticked commands on the brief's `Checks and expected evidence:` line, normalized; the allowlist of what may run. */
function briefCommands(text) {
  const line = String(text).split(/\r?\n/u).find(candidate => CHECK_FIELD.test(candidate));
  return line === undefined ? [] : [...line.matchAll(BACKTICK)].map(match => normalize(match[1]));
}

/** The argument list a command splits into without a shell, or undefined when it holds shell syntax or is not `node` or `git`. */
function commandArgv(command) {
  if (SHELL_SYNTAX.test(command)) return undefined;
  const argv = command.split(' ').filter(Boolean);
  return argv.length > 0 && ELIGIBLE.has(argv[0]) ? argv : undefined;
}

/**
 * The commands to run, each with its argument list when it is eligible, else a skip reason. The brief's own commands come first, in
 * the brief's order, so a check the brief writes in code spans is never left out for lack of a mention in a prior review; a command only
 * a prior record names is `not-in-brief`, and an ineligible one is `not-eligible`. A command repeated across sources appears once.
 */
export function selectChecks({ brief, records }) {
  const listed = briefCommands(brief);
  const allowed = new Set(listed);
  const seen = new Set();
  const selected = [];
  for (const command of [...listed.filter(entry => PROGRAM.test(entry.split(' ')[0])), ...records.flatMap(recordCommands)]) {
    if (seen.has(command)) continue;
    seen.add(command);
    if (!allowed.has(command)) { selected.push({ command, reason: 'not-in-brief' }); continue; }
    const argv = commandArgv(command);
    selected.push(argv === undefined ? { command, reason: 'not-eligible' } : { command, argv });
  }
  return selected;
}

const PAIR_LABEL = /^[ \t]*(?:[-*][ \t]+)?Required red\/green commit pairs\b[^:\n]*:/u;
const RED = /\bRED[ \t]+([0-9a-f]{7,40})\b/iu;
const GREEN = /\bGREEN[ \t]+([0-9a-f]{7,40})\b/iu;
// Only a test file under `tests/` replays: forward-slash segments of plain names (no `.` or `..`, no drive or absolute path) and plain arguments.
const REPLAY_COMMAND = /^node tests(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+\.mjs(?: (?:\.|[A-Za-z0-9_=-][A-Za-z0-9_.=-]*))*$/u;

/** The text segments of an attempt's red/green field: the label's own value and each indented line under it. */
function pairSegments(text) {
  const lines = String(text).split(/\r?\n/u);
  const start = lines.findIndex(line => PAIR_LABEL.test(line));
  if (start < 0) return [];
  const segments = [lines[start].replace(PAIR_LABEL, '')];
  for (let i = start + 1; i < lines.length && /^[ \t]+\S/u.test(lines[i]); i++) segments.push(lines[i]);
  return segments.filter(segment => segment.trim() !== '');
}

const nodeCommands = text => [...text.matchAll(BACKTICK)].map(match => normalize(match[1])).filter(command => command.split(' ')[0] === 'node');

/**
 * What the attempts' red/green fields ask to replay: a `{ attempt, red, green, command, argv }` per recorded command of each pair (the
 * commits as written, abbreviated or full, for the caller to resolve), and a skip `{ attempt, command?, reason }` for an attempt with
 * no pair (`no-red-green-pair`), a pair with no `node` command (`no-command`) or a command that is not `node tests/<file>.mjs` (`not-eligible`).
 * A pair runs from a RED commit to the next one and names a GREEN commit, so one line may hold several; its commands are its own, or the field's when it has none.
 * @param {{ id: string, text: string }[]} attempts
 */
export function replayRequests(attempts) {
  const requests = [];
  const skips = [];
  for (const { id, text } of attempts) {
    const segments = pairSegments(text);
    const pairs = segments.flatMap(segment => segment.split(/(?=\bRED[ \t]+[0-9a-f]{7,40}\b)/iu)).filter(segment => RED.test(segment) && GREEN.test(segment));
    if (pairs.length === 0) { skips.push({ attempt: id, reason: 'no-red-green-pair' }); continue; }
    for (const segment of pairs) {
      const own = nodeCommands(segment);
      const commands = own.length ? own : nodeCommands(segments.join('\n'));
      if (commands.length === 0) { skips.push({ attempt: id, reason: 'no-command' }); continue; }
      const [red, green] = [RED.exec(segment)[1].toLowerCase(), GREEN.exec(segment)[1].toLowerCase()];
      for (const command of commands) {
        if (REPLAY_COMMAND.test(command)) requests.push({ attempt: id, red, green, command, argv: command.split(' ') });
        else skips.push({ attempt: id, command, reason: 'not-eligible' });
      }
    }
  }
  return { requests, skips };
}
