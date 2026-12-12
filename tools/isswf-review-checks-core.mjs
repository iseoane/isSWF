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
 * The commands the prior records name, each with its argument list when it is in the brief and eligible, else a skip reason
 * (`not-in-brief` or `not-eligible`). A command repeated across records appears once, in the order first named.
 */
export function selectChecks({ brief, records }) {
  const allowed = new Set(briefCommands(brief));
  const seen = new Set();
  const selected = [];
  for (const command of records.flatMap(recordCommands)) {
    if (seen.has(command)) continue;
    seen.add(command);
    if (!allowed.has(command)) { selected.push({ command, reason: 'not-in-brief' }); continue; }
    const argv = commandArgv(command);
    selected.push(argv === undefined ? { command, reason: 'not-eligible' } : { command, argv });
  }
  return selected;
}
