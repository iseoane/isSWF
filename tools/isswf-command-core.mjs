// No Node imports and no `process` access, like the other guard cores: the Claude hooks module and the Pi extensions share it.

// The initiatives pane reads touched paths with these two patterns: heredoc bodies and quoted text with spaces only mention paths,
// a quoted single path is still an operand, and the rest of a heredoc's opening line, such as its output redirection, is kept.
export const HEREDOC = /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?(?:\n\s*\2\s*(?:\n|$)|$)/g;
export const QUOTED = /(["'])(?:(?!\1)[\s\S])*\1/g;

// Stands for quoted text that is not a plain word; it keeps its place as an argument and never matches a command or a flag.
const OPAQUE = '\u0001';
// Escapes the literal characters of a quoted absolute path that lex would split or read as operators, and restores them in its word.
const QUOTED_ESCAPE = '\u0002';
const SAFE_QUOTED = /^(["'])[\w@./:=+,\\-]*\1$/u;
const QUOTED_PATH_START = /^(?:\/|[A-Za-z]:[\\/])/u;
const QUOTED_PATH_UNSAFE = /[\u0001\u0002`$\n\r\t]/u;
const ESCAPED_CHAR = /[^\w@./:=+,\\-]/gu;
const UNESCAPED_CHAR = /\u0002([0-9a-f]+)\u0002/gu;
const escapeQuoted = (text) =>
  text.replace(ESCAPED_CHAR, (ch) => `${QUOTED_ESCAPE}${ch.codePointAt(0).toString(16)}${QUOTED_ESCAPE}`);
const unescapeQuoted = (text) => text.replace(UNESCAPED_CHAR, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/u;
// Commands that change the variables they name without an assignment word.
const VARIABLE_COMMANDS = new Set(['unset', 'read']);
const LOOP_KEYWORDS = new Set(['while', 'until', 'for', 'foreach']);
// A `for` or `foreach` header lists values, not a command.
const VALUE_LOOPS = new Set(['for', 'foreach']);
const PASSTHROUGH_KEYWORDS = new Set(['if', 'then', 'else', 'elif', '!', 'time']);
// How many words a leading keyword takes. Bash allows a loop, a group or `!` after `time -p`; any other flag belongs to the program `time`, which `stripPrefixes` drops.
export const keywordLength = (word, next) => {
  if (word?.toLowerCase() !== 'time' || !next?.startsWith('-')) return 1;
  return next === '-p' ? 2 : 0;
};
const BRACE_LOOP_COMMANDS = new Set(['foreach-object', '%']);

// A quoted script path with spaces stays one word that ends in the tool name, so the CI-wait rule still sees it.
const CI_STATE_QUOTED = /^(["'])[^"']*[\\/]isswf-ci-state\.mjs\1$/u;
const maskQuoted = (quoted) => {
  if (CI_STATE_QUOTED.test(quoted)) return 'isswf-ci-state.mjs';
  if (SAFE_QUOTED.test(quoted)) return quoted.slice(1, -1);
  const inner = quoted.slice(1, -1);
  // A quoted absolute path without shell expansion stays one literal argument even when it contains spaces, parentheses or shell operators.
  if (QUOTED_PATH_START.test(inner) && !QUOTED_PATH_UNSAFE.test(inner)) return escapeQuoted(inner);
  return OPAQUE;
};

// The characters of a quoted string as the shell passes them on, in one word. The shell replaces each `$(...)` of `runs` by its output, which is not known.
const passQuoted = (quoted, ansi, runs) => {
  let inner = quoted.slice(1, -1);
  for (const { from, to } of runs.toReversed()) inner = inner.slice(0, from - 1) + OPAQUE + inner.slice(to - 1);
  if (ansi) return escapeQuoted(inner.replace(/\\([\s\S])/gu, (_, c) => ({ n: '\n', r: '\r', t: '\t' })[c] ?? c));
  return escapeQuoted(quoted[0] === '"' ? inner.replace(/\\(["\\$`])/gu, '$1') : inner);
};

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
// The text that a shell with these `args`, its words as `plain`, runs with `-c`, or undefined. The value of `-o` or `-O` follows its group of flags, as in `-euo pipefail`.
function shellText(args) {
  let reads = false;
  for (let i = 0; i < args.length; i++) {
    if (!/^[-+]./u.test(args[i])) return reads ? unescapeQuoted(args[i]) : undefined;
    if (args[i] === '--rcfile' || args[i] === '--init-file') i++;
    else if (/^[-+][A-Za-z]+$/u.test(args[i])) {
      reads ||= args[i].startsWith('-') && args[i].includes('c');
      i += args[i].match(/o/giu)?.length ?? 0;
    }
  }
  return undefined;
}

// `\"` inside double quotes is an escaped quote in Bash; PowerShell ends the string there, which a Windows path before a word break shows.
const WINDOWS_PATH_START = /^(?:[A-Za-z]:\\|\\\\|\.{1,2}\\)/u;
const WORD_BREAK = /^[\s;|&)},\]]?$/u;
// A backslash before a newline continues a Bash line; after a Windows path it is the path's last character.
const WINDOWS_WORD = /^[A-Za-z]:|\\/u;
const HEREDOC_OPEN = /<<-?[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|\\?(\w[^\s;&|<>()'"`]*))/uy;
// Nesting past this depth reads the quote as a literal character, which keeps the scan finite.
const MAX_NESTING = 50;

// The index of the quote that closes the one at `start`, or -1, as `end`, and each `$( )` in it as `runs`, with its place from `start`: inside double quotes it is read as a command of its own.
function readQuote(text, start, ansi, memo, depth, literal, hooks) {
  const known = memo.get(start);
  if (known !== undefined) return known;
  const mark = text[start];
  let end = -1;
  const runs = [];
  for (let i = start + 1; i < text.length; i++) {
    const c = text[i];
    if (c === mark) {
      end = i;
      break;
    }
    if (c === '\\' && !literal && (mark === '"' || ansi)) {
      const closes =
        text[i + 1] === mark &&
        !ansi &&
        WINDOWS_PATH_START.test(text.slice(start + 1, start + 4)) &&
        WORD_BREAK.test(text[i + 2] ?? '');
      i++;
      if (closes) {
        end = i;
        break;
      }
    } else if (mark === '"' && c === '$' && text[i + 1] === '(') {
      const close = depth < MAX_NESTING ? scan(text, i + 1, memo, depth + 1, literal, hooks).end : -1;
      if (close < 0) break;
      const run = { text: text.slice(i + 2, close), from: i - start, to: close + 1 - start };
      runs.push(run);
      hooks.onSubstitution?.(run.text);
      i = close;
    }
  }
  const quote = { end, runs };
  memo.set(start, quote);
  return quote;
}

// The index of the newline that ends the last of the heredoc bodies that start after the newline at `at`.
function skipBodies(text, at, delimiters) {
  let end = at;
  for (const delimiter of delimiters) {
    while (end < text.length) {
      const from = end + 1;
      const newline = text.indexOf('\n', from);
      end = newline < 0 ? text.length : newline;
      if (text.slice(from, end).trim() === delimiter) break;
    }
  }
  return end;
}

/**
 * Reads quotes, escapes, comments, heredocs, here-strings and arithmetic in one pass, in the shell's order, and splits the text into
 * words and the operators that end a segment. From the `(` at `from`, `depth > 0`, it stops at the matching `)` and returns its index
 * as `end`, or -1 when there is none. A quote that nothing closes is a literal character, so what follows it is still read.
 */
function scan(text, from, memo, depth, literal, hooks) {
  const tokens = [];
  let word = '';
  // The same word with its quoted text as the shell passes it on, and the texts that run inside its double quotes.
  let plain = '';
  let runs = [];
  // An empty quoted string leaves `word` empty but starts a word, so a `#` after it is no comment.
  let inWord = false;
  let blocks = 0;
  let inline = 0;
  let parens = 0;
  // The open parentheses since `((`, inside which `<<` shifts and `#` is no comment.
  let arithmetic = 0;
  const heredocs = [];
  const flush = () => {
    if (word) tokens.push({ word: unescapeQuoted(word), plain, runs });
    word = '';
    plain = '';
    runs = [];
    inWord = false;
  };
  const operator = (op) => {
    flush();
    tokens.push({ op });
  };
  const add = (chars, passed = chars) => {
    word += chars;
    plain += passed;
    inWord = true;
  };
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '\\' && literal && (inWord || !/[\r\n]/u.test(next ?? ''))) add(c);
    else if (c === '\\') {
      const newline = next === '\n' ? 1 : next === '\r' && text[i + 2] === '\n' ? 2 : 0;
      if (newline && !WINDOWS_WORD.test(word)) {
        flush();
        i += newline;
      } else if (next === '\\' || next === '"' || next === "'") {
        add(c + next, escapeQuoted(next));
        i++;
      } else add(c, '');
    } else if (c === '"' || c === "'") {
      const ansi = !literal && c === "'" && word.endsWith('$');
      const { end, runs: inside } = readQuote(text, i, ansi, memo, depth, literal, hooks);
      if (end < 0) add(c);
      else {
        const quoted = text.slice(i, end + 1);
        if (!literal && plain.endsWith('$')) plain = plain.slice(0, -1);
        add(hooks.readQuoted?.(quoted) ?? maskQuoted(quoted), passQuoted(quoted, ansi, inside));
        runs.push(...inside.map((run) => run.text));
        i = end;
      }
    } else if (c === '#' && !inWord && !arithmetic) {
      while (i + 1 < text.length && text[i + 1] !== '\n') i++;
    } else if (c === '<' && next === '<' && !arithmetic) {
      HEREDOC_OPEN.lastIndex = i;
      const opened = text[i + 2] === '<' ? null : HEREDOC_OPEN.exec(text);
      if (opened) {
        flush();
        heredocs.push(opened[1] ?? opened[2] ?? opened[3]);
        i += opened[0].length - 1;
      } else {
        const operand = text[i + 2] === '<' ? '<<<' : '<<';
        add(operand);
        i += operand.length - 1;
      }
    } else if (c === '\n') {
      operator(';');
      if (heredocs.length) i = skipBodies(text, i, heredocs.splice(0)) - 1;
    } else if (/\s/u.test(c)) flush();
    else if (c === ';') operator(';');
    else if (c === '&' && next === '&') {
      operator('&&');
      i++;
    } else if (c === '&' && !word.endsWith('>') && !word.endsWith('<') && next !== '>') operator('&');
    else if (c === '|') {
      operator(next === '|' ? '||' : '|');
      if (next === '|' || next === '&') i++;
    } else if (c === '(') {
      if (word === '$' || word === '@') word = plain = '';
      operator('(');
      parens++;
      if (arithmetic || next === '(') arithmetic++;
    } else if (c === ')') {
      operator(')');
      if (arithmetic) arithmetic--;
      parens--;
      if (depth && parens === 0) return { tokens, end: i };
    } else if (c === '{' && !word) {
      operator('{');
      blocks++;
    } else if (c === '{') {
      add(c);
      inline++;
    } else if (c === '}' && inline > 0) {
      add(c);
      inline--;
    } else if (c === '}' && blocks > 0) {
      operator('}');
      blocks--;
    } else add(c);
  }
  flush();
  return { tokens, end: -1 };
}

const lex = (command, literal, hooks) => scan(command, 0, new Map(), 0, literal, hooks).tokens;

export const basename = (word) =>
  word
    .split(/[\\/]/u)
    .pop()
    .toLowerCase()
    .replace(/\.(?:cmd|exe|bat|ps1)$/u, '');

// The flags of each prefix whose value is the next word. The long flags with an optional value, such as `xargs --replace`, take it only after `=`. The value of `env --split-string` is the command itself.
const NICE_VALUE_FLAGS = ['-n', '--adjustment'];
const TIMEOUT_VALUE_FLAGS = ['-k', '--kill-after', '-s', '--signal'];
const XARGS_VALUE_FLAGS = [
  '-n',
  '--max-args',
  '-I',
  '-L',
  '-P',
  '--max-procs',
  '-d',
  '--delimiter',
  '-E',
  '-s',
  '--max-chars',
  '-a',
  '--arg-file',
  '--process-slot-var',
];
const SUDO_VALUE_FLAGS = [
  '-u',
  '--user',
  '-g',
  '--group',
  '-h',
  '--host',
  '-p',
  '--prompt',
  '-C',
  '--close-from',
  '-D',
  '--chdir',
  '-R',
  '--chroot',
  '-T',
  '--command-timeout',
  '-U',
  '--other-user',
  '-r',
  '--role',
  '-t',
  '--type',
];

// Drops the leading assignments and the wrapper prefixes (`sudo`, `env`, `command`, `exec`, `timeout <n>`, `nohup`, `nice`,
// `xargs`, `time`, `cmd /c`); `command -v` only looks a name up and `timeout /t` is a sleep, not a prefix.
export function stripPrefixes(words) {
  let rest = words;
  const dropFlags = (valueFlags) => {
    while (rest[0]?.startsWith('-')) rest = rest.slice(valueFlags.includes(rest[0]) ? 2 : 1);
  };
  for (;;) {
    const name = basename(rest[0] ?? '');
    if (ASSIGNMENT.test(rest[0] ?? '')) rest = rest.slice(1);
    else if (name === 'timeout' && DURATION.test(timeoutOperands(rest)[0] ?? '')) rest = timeoutOperands(rest).slice(1);
    else if (name === 'nohup') rest = rest.slice(1);
    else if (name === 'nice' || name === 'xargs') {
      rest = rest.slice(1);
      dropFlags(name === 'nice' ? NICE_VALUE_FLAGS : XARGS_VALUE_FLAGS);
    } else if (name === 'time') {
      rest = rest.slice(1);
      dropFlags(['-o', '--output', '-f', '--format']);
    } else if (name === 'cmd' && /^\/[ck]$/iu.test(rest[1] ?? '')) rest = rest.slice(2);
    else if (name === 'sudo') {
      rest = rest.slice(1);
      dropFlags(SUDO_VALUE_FLAGS);
    } else if (name === 'env') {
      rest = rest.slice(1);
      dropFlags(['-u', '--unset', '-C', '--chdir', '-a', '--argv0']);
    } else if (name === 'command') {
      rest = rest.slice(1);
      if (/^-[vV]$/u.test(rest[0] ?? '')) return [];
      dropFlags([]);
    } else if (name === 'exec') {
      rest = rest.slice(1);
      dropFlags(['-a']);
    } else return rest;
  }
}

// The words of a GNU `timeout` call after its flags.
function timeoutOperands(words) {
  let i = 1;
  while (words[i]?.startsWith('-')) i += TIMEOUT_VALUE_FLAGS.includes(words[i]) ? 2 : 1;
  return words.slice(i);
}

const CD_COMMANDS = new Set(['cd', 'chdir', 'pushd', 'push-location', 'set-location', 'sl']);
const VARIABLE = /^\$(?:(\w+)|\{(\w+)\})$/u;
// A directory the command spells out, or null when it is a substitution, `~`, quoted text with spaces, `-`, or a variable that no
// earlier literal assignment in the same command (`vars`) gave a value.
function literalDir(word, vars) {
  const name = VARIABLE.exec(word ?? '');
  const value = name ? vars[name[1] ?? name[2]] : word;
  return value === undefined || value === null || value === '' || value === '-' || /[$`~\u0001]/u.test(value)
    ? null
    : value;
}

// The directory a `cd`, `pushd` or `Set-Location` call moves to, as typed; `-P`-style flags, `/d` and `-Path` are skipped.
function cdTarget(args, vars) {
  let rest = args;
  while (rest.length) {
    if (rest[0] === '--') return literalDir(rest[1], vars);
    if (/^-(?:path|literalpath)$/iu.test(rest[0])) return literalDir(rest[1], vars);
    if (!/^(?:-.|\/d$)/iu.test(rest[0])) break;
    rest = rest.slice(1);
  }
  return literalDir(rest[0], vars);
}

const GIT_VALUE_OPTIONS = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--super-prefix',
  '--config-env',
  '--attr-source',
]);

// The global options of a `git` call, which come before its subcommand, and the subcommand with its arguments.
function parseGit(args, vars) {
  const git = { dirs: [], config: [], gitDir: undefined, workTree: undefined, subcommand: undefined, args: [] };
  for (let i = 0; i < args.length; i++) {
    const word = args[i];
    if (!word.startsWith('-')) return { ...git, subcommand: word, args: args.slice(i + 1) };
    const equals = word.startsWith('--') ? word.indexOf('=') : -1;
    const flag = equals < 0 ? word : word.slice(0, equals);
    if (!GIT_VALUE_OPTIONS.has(flag)) continue;
    const value = equals < 0 ? args[++i] : word.slice(equals + 1);
    if (flag === '-C') git.dirs.push(literalDir(value, vars));
    else if (flag === '-c') git.config.push(value);
    else if (flag === '--git-dir') git.gitDir = literalDir(value, vars);
    else if (flag === '--work-tree') git.workTree = literalDir(value, vars);
  }
  return git;
}

// `around` is what a quoted text takes from the segment that runs it: the counter of loop ids, its loops, its directories and its variables.
function segmentsOf(command, literal, hooks, around = { ids: { next: 0 }, loops: [], cd: [], vars: {} }) {
  const segments = [];
  const loops = [];
  let depth = 0;
  let braces = 0;
  let current = [];
  let plains = [];
  let runs = [];
  // A loop opens before its body arrives: a header, then `do` (Bash) or `{` (PowerShell). One that is still waiting for its body
  // when something else follows is no loop (`% Name`, the trailing `while (...)` of `do { } while (...)`) and is dropped.
  let header;
  // A subshell starts in its parent's directory, and a `cd` inside it does not outlive it.
  const cds = [[...around.cd]];
  // The values that earlier segments gave each variable, per depth like `cds`; `null` when the value is not literal (computed, appended, read, unset or a loop variable).
  const vars = [{ ...around.vars }];
  const openLoop = () => {
    const loop = { id: around.ids.next++, style: undefined, base: braces, paren: undefined, awaiting: false };
    loops.push(loop);
    return loop;
  };
  const dropAwaiting = () => {
    for (let i = loops.length - 1; i >= 0; i--) if (loops[i].awaiting) loops.splice(i, 1);
  };

  // The operator before the segment being read.
  let before;
  const endSegment = (after) => {
    let rest = current;
    const raw = current;
    const [passed, inside] = [plains, runs];
    [current, plains, runs] = [[], [], []];
    if (!rest.length) return;
    let valueHeader = false;
    const changed = [];
    for (;;) {
      const leading = (rest[0] ?? '').toLowerCase();
      if (leading === 'done') {
        const open = loops.findLastIndex((loop) => loop.style === 'do');
        if (open >= 0) loops.length = open;
      } else if (LOOP_KEYWORDS.has(leading)) {
        header = openLoop();
        if (leading === 'for' && /^\w+$/u.test(rest[1] ?? '')) changed.push(rest[1]);
        valueHeader = valueHeader || VALUE_LOOPS.has(leading);
      } else if (leading === 'do') {
        const pending = loops.at(-1)?.style === undefined ? loops.at(-1) : undefined;
        if (pending) {
          pending.style = 'do';
          pending.awaiting = false;
        } else openLoop();
      } else if (!PASSTHROUGH_KEYWORDS.has(leading) || !keywordLength(leading, rest[1])) break;
      rest = rest.slice(keywordLength(leading, rest[1]));
    }
    const leadingWords = raw.length - rest.length;
    rest = dropRedirections(rest);
    const words = valueHeader ? [] : stripPrefixes(rest);
    const name = words.length && words[0] !== OPAQUE ? basename(words[0]) : undefined;
    if (BRACE_LOOP_COMMANDS.has(name)) openLoop().awaiting = true;
    const segment = {
      words: rest,
      raw,
      before,
      after,
      command: name,
      args: words.slice(1),
      depth,
      loops: [...around.loops, ...loops.map((loop) => loop.id)],
      cd: [...cds[depth]],
    };
    if (name === 'git') segment.git = parseGit(segment.args, vars[depth]);
    if (CD_COMMANDS.has(name)) cds[depth].push(cdTarget(segment.args, vars[depth]));
    if (VARIABLE_COMMANDS.has(name)) changed.push(...segment.args.filter((arg) => /^\w+$/u.test(arg)));
    for (const variable of changed) vars[depth][variable] = null;
    const assignments = rest[0] === 'export' ? rest.slice(1) : rest;
    if (assignments.length && assignments.every((word) => ASSIGNMENT.test(word))) {
      for (const word of assignments) {
        const equals = word.indexOf('='),
          append = word[equals - 1] === '+';
        vars[depth][word.slice(0, append ? equals - 1 : equals)] = append
          ? null
          : literalDir(word.slice(equals + 1), vars[depth]);
      }
    }
    segments.push(segment);
    if (!hooks.nested) return;
    const nested = {
      ids: around.ids,
      // The list of a `for` is read once, before its loop.
      loops: valueHeader ? segment.loops.slice(0, -1) : segment.loops,
      cd: segment.cd,
      vars: vars[depth],
    };
    const read = (text, asLiteral) => {
      for (const inner of segmentsOf(text, asLiteral, hooks, nested)) segments.push({ ...inner, nested: true });
    };
    for (const text of inside) read(text, literal);
    const text = SHELLS.has(name)
      ? shellText(stripPrefixes(dropRedirections(passed.slice(leadingWords))).slice(1))
      : undefined;
    if (text !== undefined) read(text, false);
  };

  for (const token of lex(command, literal, hooks)) {
    if (token.word !== undefined) {
      if ((current[0] ?? token.word) !== 'do') dropAwaiting();
      current.push(token.word);
      plains.push(token.plain);
      runs.push(...token.runs);
      continue;
    }
    header = undefined;
    endSegment(token.op);
    before = token.op;
    if (token.op === '(') {
      if (header) header.paren = depth;
      else dropAwaiting();
      cds[depth + 1] = [...cds[depth]];
      vars[depth + 1] = { ...vars[depth] };
      depth++;
    } else if (token.op === ')') {
      depth = Math.max(0, depth - 1);
      cds.length = depth + 1;
      vars.length = depth + 1;
      for (const loop of loops) if (loop.paren === depth) loop.awaiting = true;
    } else if (token.op === '{') {
      const pending = loops.findLast((loop) => loop.style === undefined);
      if (pending) {
        pending.style = 'brace';
        pending.base = braces;
        pending.awaiting = false;
      }
      cds[depth + 1] = [...cds[depth]];
      vars[depth + 1] = { ...vars[depth] };
      depth++;
      braces++;
    } else if (token.op !== '}' && token.op !== ';') dropAwaiting();
    if (token.op === '}') {
      depth = Math.max(0, depth - 1);
      cds.length = depth + 1;
      vars.length = depth + 1;
      braces = Math.max(0, braces - 1);
      const open = loops.findLastIndex((loop) => loop.style === 'brace' && loop.base === braces);
      if (open >= 0) loops.length = open;
    }
  }
  endSegment();
  return segments;
}

// Bash escapes with a backslash and PowerShell keeps it. The text does not tell which shell runs it, so a command where that moves a quote or joins two lines is read both ways.
const AMBIGUOUS = /\\(?:"|\r?\n)/u;
const readings = (command, { bash = false, ...hooks } = {}) =>
  !bash && AMBIGUOUS.test(command)
    ? [segmentsOf(command, false, hooks), segmentsOf(command, true, hooks)]
    : [segmentsOf(command, false, hooks)];

/**
 * Splits a command into segments, those of the Bash reading first and then the ones only the PowerShell reading has (`readings`), on `&&`, `||`, `;`, `|`, `&` and newlines, after setting aside heredocs, comments and quoted text in the order the shell reads them.
 * Each segment has its `words`, its normalized `command` (a lower-case basename without `.cmd` or `.exe`) with its `args`, the
 * parenthesis and brace `depth`, and the ids of the loops it is inside (`loops`). `raw` holds its words before keywords, redirections
 * and prefixes are dropped, and `before` and `after` the operators around it (undefined at either end of the command).
 * Every segment also has `cd`, the directories that earlier `cd` and `pushd` segments at the same depth moved to, as typed
 * (`null` when not literal; a `$NAME` or `${NAME}` word is literal when an earlier `NAME=value` or `export NAME=value` segment at the
 * same depth, or in an enclosing one, gave `NAME` a literal value; the last assignment wins), and a `git` segment has `git`: `dirs` (`-C`), `config` (`-c`), `gitDir`, `workTree`, `subcommand` and `args`.
 *
 * The guards call it without `options`. A caller that needs more can ask for: `bash`, only the Bash reading; `readQuoted(quoted)`, the characters to
 * read in place of a quoted string, or undefined to hide it as usual; `onSubstitution(text)`, called with the text of each `$(...)` inside double quotes;
 * and `nested`, also the segments of the texts that run inside quotes, at any depth: each `$(...)` in double quotes and what a shell runs with `-c`. They follow the segment that runs them, inside its loops, and have `nested: true`.
 */
export function tokenize(command, options) {
  const [segments, other = []] = readings(command, options);
  const key = ({ raw, cd, nested }) => JSON.stringify([raw, cd, nested]);
  const known = new Set(segments.map(key));
  return [...segments, ...other.filter((segment) => !known.has(key(segment)))];
}

/**
 * The `git commit` segments of `command` as `{ segment, earlier }`, with the segments before each one in the same reading, so a caller that gives meaning to their order never mixes the two readings.
 * A commit of the PowerShell reading in the same place as a Bash one, after the same commands and in the same directory, is that commit with its quoted text split differently, so only the Bash one is returned.
 */
export function commitsOf(command) {
  const [bash, powershell = []] = readings(command).map((segments) =>
    segments.flatMap((segment, position) =>
      segment.git?.subcommand === 'commit' ? [{ segment, earlier: segments.slice(0, position) }] : [],
    ),
  );
  const key = ({ segment: { cd, git }, earlier }) =>
    JSON.stringify([
      cd,
      git.dirs,
      git.gitDir,
      git.workTree,
      earlier.map((other) => [other.command, other.git?.subcommand]),
    ]);
  const known = new Set(bash.map(key));
  return [...bash, ...powershell.filter((commit) => !known.has(key(commit)))];
}

const MAX_SLEEP_SECONDS = 900;
const SUFFIX_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 };
const DURATION = /^(\d+(?:\.\d+)?|\.\d+)([smhd]?)$/u;

// The seconds one `sleep`, `Start-Sleep` or `timeout /t` waits, 0 when it cannot be read, and undefined for any other segment.
function sleepSeconds({ command, args }) {
  if (command === 'timeout') {
    const at = args.findIndex((arg) => arg.toLowerCase() === '/t');
    if (at < 0) return undefined;
    const value = Number(args[at + 1]);
    return value < 0 ? Infinity : Number.isFinite(value) ? value : 0;
  }
  if (command !== 'sleep' && command !== 'start-sleep') return undefined;
  let seconds = 0;
  for (let i = 0; i < args.length; i++) {
    const flag = /^-(m|s)/iu.exec(args[i])?.[1].toLowerCase();
    const value = DURATION.exec(flag ? (args[++i] ?? '') : args[i]);
    if (value) seconds += Number(value[1]) * (flag === 'm' ? 0.001 : (SUFFIX_SECONDS[value[2]] ?? 1));
    else if (!flag && args[i]?.toLowerCase() === 'infinity') seconds = Infinity;
  }
  return seconds;
}

const SHARED_NOTE =
  'This is a process rule, not a retry signal: do not rephrase the command to get past it. Use the alternative, or report the blocker.';
const CI_REASON = `Continuous CI waiting is refused. Use a native completion event (\`gh pr checks --watch\` or \`gh run watch\`, in the background where the host supports it), one bounded deferred check (one sleep of at most ${MAX_SLEEP_SECONDS} seconds, then one \`gh pr checks\` or \`node <factory-root>/tools/isswf-ci-state.mjs --pr <n>\`), or report CI as pending; see <factory-root>/.agents/roles/references/feature-delivery.md. ${SHARED_NOTE}`;
/** The package refusal; `note` says what installs the project where the command runs allows. */
export const packageRefusal = (note = '') => ({
  rule: 'package-acquisition',
  reason: `Package acquisition is refused. Use the tools already installed. ${note}${note ? ' ' : ''}isSWF's pinned delegation install \`npm ci --prefix <pinned prefix> --ignore-scripts\` is allowed (the pinned prefix is an absolute path ending in /isswf/acpx, with optional --no-audit and --no-fund). ${SHARED_NOTE}`,
});

// `node <path>/isswf-ci-state.mjs` reads a PR's CI state once, so it is a bounded check like `gh`.
const CI_STATE_TOOL = /(?:^|[\\/])isswf-ci-state\.mjs$/u;
const isCiCall = ({ command, args }) =>
  command === 'gh' || (command === 'node' && args.some((arg) => CI_STATE_TOOL.test(arg)));

function ciWaiting(segments) {
  const refusal = { rule: 'ci-waiting', reason: CI_REASON };
  let slept = 0;
  const sleepLoops = new Set();
  const ghLoops = new Set();
  for (const segment of segments) {
    const { command, args, loops } = segment;
    if (isCiCall(segment)) {
      // `gh pr checks --watch` and `gh run watch` end when the checks finish, so they count as a native completion event.
      if (slept > MAX_SLEEP_SECONDS) return refusal;
      for (const id of loops) ghLoops.add(id);
    }
    if (command === 'watch' && args.some((arg) => basename(arg) === 'gh' || CI_STATE_TOOL.test(arg))) return refusal;
    const seconds = sleepSeconds({ command, args });
    if (seconds !== undefined) {
      slept += seconds;
      for (const id of loops) sleepLoops.add(id);
    }
  }
  return [...ghLoops].some((id) => sleepLoops.has(id)) ? refusal : undefined;
}

// `pgrep -f` and `pkill -f` match the full command line, which includes the waiting shell's own command, so a loop on them never ends.
const PROCESS_WAIT_REASON = `A wait that matches process names with \`pgrep -f\` or \`pkill -f\` in a loop is refused: the pattern matches its own shell's command line, so the loop never ends. Wait for the runs' result files with \`node <factory-root>/tools/isswf-wait.mjs --timeout <seconds> <record dir or result file>...\` (it prints each run's status as JSON and exits non-zero on timeout). ${SHARED_NOTE}`;
const FULL_MATCH_FLAG = /^(?:-[a-z]*f[a-z]*|--full)$/u;
const isFullMatch = ({ command, args }) =>
  (command === 'pgrep' || command === 'pkill') && args.some((arg) => FULL_MATCH_FLAG.test(arg));
const isWatchedFullMatch = ({ command, args }) =>
  command === 'watch' &&
  args.some((arg) => /^(?:pgrep|pkill)$/u.test(basename(arg))) &&
  args.some((arg) => FULL_MATCH_FLAG.test(arg));

const processWaiting = (segments) =>
  segments.some((segment) => (isFullMatch(segment) && segment.loops.length > 0) || isWatchedFullMatch(segment))
    ? { rule: 'process-waiting', reason: PROCESS_WAIT_REASON }
    : undefined;

const LOCKED_PREFIXES = ['tooling/quality', 'tooling/host-tests'];
const normalizedPath = (path) =>
  (path ?? '')
    .replaceAll('\\', '/')
    .replace(/^(?:\.\/)+/u, '')
    .replace(/\/+$/u, '');
// A relative locked path, or an absolute one with no `.` or `..` segment that ends in a locked path. The core has no
// project root, so an absolute path is not checked to be inside the project.
const isSafePrefix = (path, prefixes) => {
  const n = normalizedPath(path);
  return (
    prefixes.includes(n) ||
    (/^(?:\/|[A-Za-z]:\/)/u.test(n) &&
      !n.split('/').some((part) => part === '.' || part === '..') &&
      prefixes.some((l) => n.endsWith(`/${l}`)))
  );
};
const isLockedPrefix = (path) => isSafePrefix(path, LOCKED_PREFIXES);
// An absolute pinned delegation prefix ends in /isswf/acpx and has no `.` or `..` segment; the core does not resolve it.
const isPinnedInstallPrefix = (path) => {
  const n = normalizedPath(path);
  return (
    /^(?:\/|[A-Za-z]:\/)/u.test(n) &&
    !n.split('/').some((part) => part === '.' || part === '..') &&
    n.endsWith('/isswf/acpx')
  );
};
// Redirection words are not arguments of the command they follow; a lone operator also consumes its target.
const REDIRECTION = /^(?:\d*|\*|&)?(?:>>?|<|>&|&>|>\|)/u;
const REDIRECTION_ALONE = /^(?:\d*|\*|&)?(?:>>?|<|>&|&>|>\|)$/u;
function dropRedirections(words) {
  const kept = [];
  for (let i = 0; i < words.length; i++) {
    if (!REDIRECTION.test(words[i])) kept.push(words[i]);
    else if (REDIRECTION_ALONE.test(words[i])) i++;
  }
  return kept;
}
// `npm ci` and its aliases, which all keep the locked exception.
const NPM_CI = new Set(['ci', 'clean-install', 'ic', 'install-clean', 'isntall-clean']);
// `npm ci --prefix <locked directory> --ignore-scripts`, with no package arguments and no other flag, in any order.
function lockedInstall(args) {
  let prefix;
  let ignoreScripts = false;
  let ci = 0;
  for (let i = 0; i < args.length; i++) {
    if (NPM_CI.has(args[i])) ci++;
    else if (args[i] === '--ignore-scripts') ignoreScripts = true;
    else if (args[i] === '--prefix') prefix = args[++i];
    else if (args[i].startsWith('--prefix=')) prefix = args[i].slice('--prefix='.length);
    else if (args[i] !== '--no-audit' && args[i] !== '--no-fund') return undefined;
  }
  if (ci !== 1 || !ignoreScripts) return undefined;
  if (isLockedPrefix(prefix)) return { kind: 'locked', prefix: normalizedPath(prefix) };
  if (isPinnedInstallPrefix(prefix)) return { kind: 'pinned', prefix: normalizedPath(prefix) };
  return undefined;
}

const VALUE_FLAGS = new Set([
  '--prefix',
  '-c',
  '--workspace',
  '--registry',
  '--cache',
  '--userconfig',
  '--loglevel',
  '--cwd',
  '--dir',
  '-C',
  '--filter',
  '--directory',
  '--project',
]);
// Flags that take a value only for the command that names them.
const COMMAND_VALUE_FLAGS = {
  npm: ['-w'],
  composer: ['--working-dir', '-d'],
  uv: ['--python', '-p'],
  bundle: ['--gemfile'],
  cargo: ['--config'],
};
// The first word that is neither a flag nor the value of a flag that takes one.
function subcommand(args, from = 0, valueFlags = []) {
  for (let i = from; i < args.length; i++) {
    if (!args[i].startsWith('-')) return { name: args[i], next: i + 1 };
    if (VALUE_FLAGS.has(args[i]) || valueFlags.includes(args[i])) i++;
  }
  return { name: undefined, next: args.length };
}

// The subcommands that download packages, or run one they download, per package manager. Build, test and run commands are not here.
const INSTALLERS = {
  npm: [
    ...['install', 'i', 'add', 'in', 'ins', 'inst', 'insta', 'instal', 'isnt', 'isnta', 'isntal', 'isntall'],
    ...['install-test', 'it', 'install-ci-test', 'cit', 'clean-install-test', 'sit'],
    ...['exec', 'x', 'update', 'up', 'upgrade', 'udpate', 'create', 'dedupe', 'ddp'],
  ],
  // `pnpm exec` runs a binary the project already installed; it never fetches one, unlike `npm exec` and `pnpm dlx`.
  pnpm: ['dlx', 'add', 'install', 'i', 'update', 'up', 'upgrade', 'create', 'install-test', 'it', 'dedupe'],
  yarn: ['dlx', 'add', 'install', 'up', 'upgrade', 'upgrade-interactive', 'create', 'dedupe'],
  bun: ['add', 'a', 'install', 'i', 'x', 'ci', 'update', 'create', 'c', 'upgrade'],
  go: ['install', 'get'],
  poetry: ['add', 'install', 'update', 'sync'],
  uv: ['add', 'sync'],
  gem: ['install', 'i', 'update', 'fetch', 'exec'],
  composer: ['install', 'i', 'require', 'r', 'update', 'u', 'upgrade', 'reinstall', 'create-project'],
  bundle: ['install', 'add', 'update'],
  cargo: ['install', 'add', 'update', 'fetch', 'binstall'],
  pip: ['install', 'download', 'wheel'],
};
// Subcommands whose second word decides: `<manager> <group> <action>`.
const GROUPS = {
  uv: { pip: ['install', 'sync'], tool: ['install', 'run', 'upgrade', 'update'], python: ['install', 'upgrade'] },
  poetry: { self: ['add', 'install', 'update', 'sync'] },
  go: { mod: ['download'] },
  npm: { audit: ['fix'] },
  dotnet: {
    tool: ['install', 'update', 'restore'],
    new: ['install'],
    workload: ['install', 'update'],
    package: ['add'],
  },
};
// Flags of `go run` that take the next word as their value.
const GO_RUN_VALUE_FLAGS = [
  '-tags',
  '-ldflags',
  '-gcflags',
  '-asmflags',
  '-exec',
  '-mod',
  '-modfile',
  '-overlay',
  '-p',
];
const ALWAYS = new Set(['npx', 'bunx', 'uvx', 'pipx', 'corepack']);
// A bare call of these installs; with only a version or help flag it prints and exits.
const BARE_INSTALLERS = new Set(['yarn', 'bundle']);
// Package managers that `python -m <name>` runs.
const PYTHON_MODULES = /^(?:pip[\d.]*|poetry|uv|pipx)$/u;
const INFORMATION_FLAG = /^(?:-v|--version|-h|--help)$/u;

export function acquires({ command, args }) {
  if (ALWAYS.has(command)) return true;
  // `pip3`, `pip3.12` and other versions are `pip`.
  const manager = /^pip[\d.]*$/u.test(command) ? 'pip' : command;
  const { name, next } = subcommand(args, 0, COMMAND_VALUE_FLAGS[manager]);
  if (manager === 'npm' && NPM_CI.has(name)) return lockedInstall(args) === undefined;
  // `npm init <package>` downloads and runs a `create-<package>`; without one it only writes a manifest.
  if (manager === 'npm' && (name === 'init' || name === 'innit')) return subcommand(args, next).name !== undefined;
  if (BARE_INSTALLERS.has(manager) && name === undefined) return !args.some((arg) => INFORMATION_FLAG.test(arg));
  // `yarn global <command>` and `yarn workspace <name> <command>` run that command.
  if (manager === 'yarn' && (name === 'global' || name === 'workspace')) {
    const rest = args.slice(name === 'global' ? next : subcommand(args, next).next);
    return rest.length > 0 && acquires({ command: manager, args: rest });
  }
  if (manager === 'yarn' && name === 'workspaces') return subcommand(args, next).name === 'focus';
  if (manager === 'composer' && name === 'global') return acquires({ command: manager, args: args.slice(next) });
  // `cargo +<toolchain> install` names the toolchain first.
  if (manager === 'cargo' && name?.startsWith('+')) return acquires({ command: manager, args: args.slice(next) });
  // `go run <package>@<version>` downloads the package; the words after the package are the program's own.
  if (manager === 'go' && name === 'run')
    return subcommand(args, next, GO_RUN_VALUE_FLAGS).name?.includes('@') === true;
  if (manager === 'dotnet' && name === 'add') return args.slice(next, next + 2).includes('package');
  const actions = GROUPS[manager]?.[name];
  if (actions) return actions.includes(subcommand(args, next).name);
  if (/^(?:python[\d.]*|py)$/u.test(manager)) {
    const at = args.indexOf('-m');
    const module = at < 0 ? undefined : args[at + 1];
    return PYTHON_MODULES.test(module ?? '') && acquires({ command: module, args: args.slice(at + 2) });
  }
  return INSTALLERS[manager]?.includes(name) ?? false;
}

const packageAcquisition = (segments) => (segments.some(acquires) ? packageRefusal() : undefined);

const PINNED_FILES = ['package.json', 'package-lock.json'];
const LOCK_OVERRIDE = 'npm-shrinkwrap.json';
const refusePinned = (detail) => ({
  rule: 'package-acquisition',
  reason: `Package acquisition is refused. ${detail} ${SHARED_NOTE}`,
});

/** The normalized prefixes of every syntactically allowed pinned delegation `npm ci` that `command` runs. */
export function pinnedInstallPrefixes(command) {
  if (typeof command !== 'string') return [];
  const prefixes = [];
  for (const segment of tokenize(command, { nested: true })) {
    if (segment.command !== 'npm' || !NPM_CI.has(subcommand(segment.args).name)) continue;
    const install = lockedInstall(segment.args);
    if (install?.kind === 'pinned') prefixes.push(install.prefix);
  }
  return prefixes;
}

/**
 * Refuses a pinned delegation install unless the prefix holds the release's own `delegation` manifest and lockfile bytes
 * and npm would use that lockfile as its effective input: no `npm-shrinkwrap.json` may override it in the release or prefix.
 * `readRelease(file)` and `readPrefix(prefix, file)` return each file's text; missing or different content is a refusal.
 */
export async function checkPinnedInstallInputs(command, { readRelease, readPrefix }) {
  const prefixes = pinnedInstallPrefixes(command);
  if (!prefixes.length) return undefined;
  const releaseOverride = await readRelease(LOCK_OVERRIDE).catch(() => undefined);
  if (typeof releaseOverride === 'string')
    return refusePinned(
      `The delegation directory of the isSWF release must not ship ${LOCK_OVERRIDE}; npm would use it instead of <factory-root>/delegation/package-lock.json.`,
    );
  for (const prefix of prefixes) {
    const prefixOverride = await readPrefix(prefix, LOCK_OVERRIDE).catch(() => undefined);
    if (typeof prefixOverride === 'string')
      return refusePinned(
        `The pinned delegation prefix ${prefix} must not contain ${LOCK_OVERRIDE}; npm uses it instead of the checked package-lock.json, so it is missing or differs from the release copy.`,
      );
    for (const file of PINNED_FILES) {
      const shipped = await readRelease(file).catch(() => undefined);
      const actual = await readPrefix(prefix, file).catch(() => undefined);
      if (typeof shipped !== 'string' || actual !== shipped)
        return refusePinned(
          `The pinned delegation prefix ${prefix} must hold the release's <factory-root>/delegation/package.json and <factory-root>/delegation/package-lock.json unchanged; ${file} is missing or differs from the release copy.`,
        );
    }
  }
  return undefined;
}

// Direct host delegation routes bypass isswf dispatch, which owns the pinned adapters, role read-only and evidence guards.
const SHARED_ROUTE_NOTE =
  'This is a process rule, not a retry signal: do not rephrase the command to get past it. Delegate the role through `node <factory-root>/tools/isswf-dispatch.mjs --project <checkout> --agent <claude|pi|codex|opencode> --role <role> --task-file <absolute task.md> --record-dir <absolute dir> [--acpx <absolute path to acpx cli.js>]` (`isswf dispatch`) instead.';
const RAW_ACPX_REASON = `Direct acpx use is refused (raw-acpx). ${SHARED_ROUTE_NOTE}`;
const RETIRED_LAUNCHER_REASON = `A retired launcher is refused (retired-launcher). ${SHARED_ROUTE_NOTE}`;
const NODE_VALUE_FLAGS = new Set([
  '-e',
  '--eval',
  '-p',
  '--print',
  '-r',
  '--require',
  '--import',
  '--loader',
  '--experimental-loader',
  '--conditions',
  '-C',
  '--input-type',
  '--env-file',
  '--env-file-if-exists',
]);
// Node runs the first operand that is not one of its own flags as the script.
export function nodeScript(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') return args[i + 1];
    if (!arg.startsWith('-') || arg === '-') return arg;
    if (NODE_VALUE_FLAGS.has(arg)) i += 1;
  }
  return undefined;
}
const slashPath = (value) => (typeof value === 'string' ? value.replaceAll('\\', '/') : '');
const isAcpxCall = ({ command, args }) =>
  command === 'acpx' ||
  (command === 'node' &&
    /(?:^|\/)node_modules\/acpx\/dist\/cli\.js$|(?:^|\/)acpx\/dist\/cli\.js$/u.test(slashPath(nodeScript(args))));
const isRetiredLauncher = ({ command, args }) =>
  command === 'isswf-pi-launch' ||
  command === 'isswf-pi-launch.mjs' ||
  command === 'isswf-review-launch' ||
  command === 'isswf-review-launch.mjs' ||
  (command === 'node' && /(?:^|\/)isswf-(?:pi|review)-launch\.mjs$/u.test(slashPath(nodeScript(args))));
const delegationRoute = (segments) => {
  if (segments.some(isAcpxCall)) return { rule: 'raw-acpx', reason: RAW_ACPX_REASON };
  if (segments.some(isRetiredLauncher)) return { rule: 'retired-launcher', reason: RETIRED_LAUNCHER_REASON };
  return undefined;
};

const RULES = [ciWaiting, processWaiting, delegationRoute, packageAcquisition];

/** The first rule that refuses `command` or a text it runs from inside quotes, as `{ rule, reason }`, or undefined. `rules` is replaceable for tests. */
export function checkCommand(command, rules = RULES) {
  if (typeof command !== 'string') return undefined;
  const read = readings(command, { nested: true });
  // A project can allow what the last rule refuses, so no reading may show that refusal before one of another rule.
  for (const rule of rules)
    for (const segments of read) {
      const refusal = rule(segments);
      if (refusal) return refusal;
    }
  return undefined;
}

export const denyText = ({ rule, reason }) => `isSWF command guard (${rule}): ${reason}`;

/**
 * The verdict a host applies before a shell command runs: `{ deny }` with the refusal text, or `{}`.
 * It fails open: this guard enforces a process rule, not an authority, so an error in it must not block every shell call.
 */
export function guardCommand(command, rules) {
  try {
    const refusal = checkCommand(command, rules);
    return refusal ? { deny: denyText(refusal) } : {};
  } catch {
    return {};
  }
}
