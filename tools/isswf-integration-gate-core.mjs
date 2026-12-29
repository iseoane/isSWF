// No Node imports, like isswf-records-push-guard-core.mjs: the caller passes a `git` runner and a `read` function.
import { targetDir } from './isswf-branch-guard-core.mjs';
import { baseBranchRef, resolveBaseBranch } from './isswf-base-branch.mjs';
import { basename, keywordLength, stripPrefixes, tokenize } from './isswf-command-core.mjs';
import { commitOwnPaths } from './isswf-handoff-coverage-core.mjs';
import { parsePlan, planIntegration, stateOf } from './isswf-plan-core.mjs';
import { parsePush } from './isswf-records-push-guard-core.mjs';

const MODE_LINE = /^- Integration gate: (off|observe|enforce)\s*$/mu;
const STATE_DIRECTORIES = ['.isswf', '.factory'];
const STAMP_TIERS = new Set(['job', 'initiative']);

/**
 * Whether the job head `head` is merged into the ref `into`: `merged`, `unmerged`, or `no-own-commits` for a head on the first-parent chain of
 * `into`. The integration commands merge with a merge commit, so such a head is in that history only because its branch holds no commit of its
 * own, or because it was merged by fast-forward. `git(argv, cwd)` answers `{ exitCode, stdout }`; a Git fault throws `merge-state-unreadable`.
 */
export async function mergeStateOf(root, head, into, git) {
  const unreadable = () =>
    Object.assign(Error(`git cannot say whether ${head} is merged into ${into}`), { code: 'merge-state-unreadable' });
  const ancestor = await git(['merge-base', '--is-ancestor', head, into], root);
  if (ancestor.exitCode === 1) return 'unmerged';
  if (ancestor.exitCode !== 0) throw unreadable();
  const chain = await git(['rev-list', '--first-parent', into, '--not', `${head}^@`], root);
  if (chain.exitCode !== 0) throw unreadable();
  return chain.stdout.split(/\r?\n/u).includes(head) ? 'no-own-commits' : 'merged';
}

// The store `isswf-verify` writes its stamps to, under the common git directory that every worktree of the repository shares.
const STAMP_DIRECTORY = 'isswf/verification-stamps';
const COMMIT_SHA = /^[0-9a-f]{40}$/u;
// Without a base ref to stop at, a walk looks at this many commits of the head's history.
const WALK_LIMIT = 200;
const MERGE_VALUE_OPTIONS = new Set([
  '-m',
  '-F',
  '-s',
  '-X',
  '--message',
  '--file',
  '--strategy',
  '--strategy-option',
  '--into-name',
  '--cleanup',
]);
const MERGE_CONTROL = new Set(['--abort', '--continue', '--quit']);
const GH_VALUE_FLAGS = new Set(['-R', '--repo']);
const INITIATIVE_ID = /^[A-Z][A-Z0-9-]{0,63}$/u;
// A line of the pull request text that states why it is outside the open initiative; the placeholder of the message is no reason.
const DECLARATION = /^[ \t]*Outside initiative:[ \t]*(?!<reason>[ \t]*$)\S/mu;
// The most a body file may hold when it is read before the command runs; GitHub accepts at most 65,536 characters, which is under this in any encoding.
const BODY_LIMIT = 1 << 18;
// Marks, inside a word, text whose effective spelling the shell decides: an expansion, a backslash escape or a pattern. A word carrying it is no literal text or path.
const DYNAMIC = '\0';
const stripDynamic = (word) => word.replaceAll(DYNAMIC, '');

/** The commit operands of a `git merge`, or none for a control flag. */
function mergeOperands(args) {
  const operands = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (MERGE_CONTROL.has(arg)) return [];
    if (arg === '--') {
      operands.push(...args.slice(index + 1));
      break;
    }
    if (MERGE_VALUE_OPTIONS.has(arg)) {
      index += 1;
      continue;
    }
    if (!arg.startsWith('-')) operands.push(arg);
  }
  return operands;
}

/** The refs a `git push` publishes to a branch other than `base`; an empty refspec list pushes the current branch, which is `HEAD`. */
function pushedRefs(refspecs, base, current) {
  if (!refspecs.length) return current === undefined || current === base ? [] : ['HEAD'];
  const refs = [];
  for (const refspec of refspecs) {
    const [from, named] = refspec.replace(/^\+/u, '').split(':');
    // A delete has no source; a push to the base stays with the records push guard.
    const to = named ?? (from === 'HEAD' || from === '@' ? current : from);
    if (from && to !== base && to !== `refs/heads/${base}`) refs.push(from);
  }
  return refs;
}

// The flags of `gh` itself, before its command: the index after them and the repository they name.
function ghGlobalFlags(args) {
  let index = 0;
  let repo;
  while (args[index]?.startsWith('-')) {
    if (GH_VALUE_FLAGS.has(args[index])) repo = args[index + 1];
    else if (args[index].startsWith('--repo=')) repo = args[index].slice('--repo='.length);
    index += GH_VALUE_FLAGS.has(args[index]) ? 2 : 1;
  }
  return { index, repo };
}

// The options of `gh pr create` that take a value, by name: the value of one is never read as another option.
const CREATE_VALUE_OPTIONS = new Map([
  ['--assignee', 'a'],
  ['-a', 'a'],
  ['--base', 'B'],
  ['-B', 'B'],
  ['--body', 'b'],
  ['-b', 'b'],
  ['--body-file', 'F'],
  ['-F', 'F'],
  ['--head', 'H'],
  ['-H', 'H'],
  ['--label', 'l'],
  ['-l', 'l'],
  ['--milestone', 'm'],
  ['-m', 'm'],
  ['--project', 'p'],
  ['-p', 'p'],
  ['--reviewer', 'r'],
  ['-r', 'r'],
  ['--template', 'T'],
  ['-T', 'T'],
  ['--title', 't'],
  ['-t', 't'],
  ['--repo', 'R'],
  ['-R', 'R'],
]);

/** The options of a `gh pr create` (after gh's own flags such as `--repo X`), or undefined for another command; `head` is undefined without the flag or for a `owner:branch` fork head, and `body` is the effective one, `{ kind: 'text' | 'file', value }`, or undefined when there is none or the command does not spell it out: two kinds of body option, an expansion, a backslash, a pattern or a standard-input marker in its value. */
function ghPrCreate(args) {
  const { index, ...flags } = ghGlobalFlags(args);
  let { repo } = flags;
  if (args[index] !== 'pr' || args[index + 1] !== 'create') return undefined;
  const rest = args.slice(index + 2);
  let head;
  const bodies = [];
  const take = (option, value) => {
    if (option === 'H') head = value && stripDynamic(value);
    else if (option === 'R') repo = value && stripDynamic(value);
    else if (option === 'b') bodies.push({ kind: 'text', value });
    else if (option === 'F') bodies.push({ kind: 'file', value });
  };
  for (let at = 0; at < rest.length; at += 1) {
    const arg = rest[at];
    if (arg === '--') break;
    if (arg.startsWith('--')) {
      const equals = arg.indexOf('=');
      const option = CREATE_VALUE_OPTIONS.get(equals < 0 ? arg : arg.slice(0, equals));
      if (option !== undefined) take(option, equals < 0 ? rest[++at] : arg.slice(equals + 1));
    } else if (arg.startsWith('-')) {
      // A cluster of short options such as `-dtTitle`: the first option that takes a value ends it, with the rest of the word, or the next word, as its value.
      for (let char = 1; char < arg.length; char += 1) {
        const option = CREATE_VALUE_OPTIONS.get(`-${arg[char]}`);
        if (option === undefined) continue;
        const attached = arg.slice(char + 1);
        take(option, attached === '' ? rest[++at] : attached.replace(/^=/u, ''));
        break;
      }
    }
  }
  // `gh` loads a body file into the body after it reads the flags, so a command with both kinds has an effective body that depends on gh's rules, not on the command text.
  const last = bodies.at(-1);
  const spelled =
    last?.value !== undefined && !last.value.includes(DYNAMIC) && bodies.every(({ kind }) => kind === last.kind);
  return {
    repo,
    head: head === undefined || head.includes(':') ? undefined : head,
    forked: head?.includes(':') === true,
    body: spelled ? last : undefined,
  };
}

// What after a `$` makes the shell expand it: a name, a number or a special parameter, `${`, and a `$'...'` or `$"..."` string.
const EXPANDS = /^[\w{@*#?!$'"-]$/u;
const CD_COMMANDS = new Set(['cd', 'chdir', 'pushd', 'push-location', 'set-location', 'sl']);
// Words that start a command in the position of the next one.
const COMMAND_LEADERS = new Set(['if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', 'time', '{']);
// A word that starts with a drive letter is a Windows path, in which PowerShell reads a backslash outside quotes as a separator.
const DRIVE_PATH = /^[A-Za-z]:(?:[\\/]|$)/u;
// A separator as the scanner marks it, before the first character of a name or at the end of the path. An escaped space or symbol does not match.
const MARKED_SEPARATOR = new RegExp(String.raw`(\\[\p{L}\p{N}._\\-]?)${DYNAMIC}`, 'gu');
// A directory the command spells out, or null for `-`, a variable, a substitution, `~` or a word with text the scanner could not read literally (`DYNAMIC`): a guessed directory could name a different one than the shell enters.
function literalDir(word) {
  const path = DRIVE_PATH.test(word ?? '') ? word.replace(MARKED_SEPARATOR, '$1') : word;
  return path === undefined || path === '-' || path.includes(DYNAMIC) || /[$`~]/u.test(path) ? null : path;
}

// The directory a `cd`, `pushd` or `Set-Location` call moves to, as typed; flags, `/d` and `-Path` are skipped.
function cdTarget(args) {
  for (let at = 0; at < args.length; at += 1) {
    if (/^-(?:literal)?path$/iu.test(args[at])) return literalDir(args[at + 1]);
    if (!/^(?:-.|\/d$)/iu.test(args[at])) return literalDir(args[at]);
  }
  return null;
}

// The name and the arguments of the command that `words` hold, after its leaders and prefixes; the name is undefined when there is none.
function commandOf(words) {
  let lead = 0;
  for (let taken = 1; taken && COMMAND_LEADERS.has(words[lead]); lead += taken)
    taken = keywordLength(words[lead], words[lead + 1]);
  const [first, ...args] = stripPrefixes(words.slice(lead));
  return { name: first === undefined ? undefined : basename(stripDynamic(first)), args };
}

// The delimiter of the heredoc whose `<<` is at `at`, with the length of the delimiter text after the operator, or undefined.
function heredocOpening(text, at) {
  const found = /^<<(-?)[ \t]*(['"]?)([^\s'"()<>|&;]+)\2/u.exec(text.slice(at, at + 200));
  return found && { heredoc: { delimiter: found[3], dashed: found[1] === '-' }, length: found[0].length - 2 };
}

// The index after the bodies of the pending heredocs, which start at `from`; `heredocs` is emptied.
function afterHeredocs(text, from, heredocs) {
  let stop = from;
  for (const { delimiter, dashed } of heredocs.splice(0)) {
    for (;;) {
      const next = text.indexOf('\n', stop);
      const line = text.slice(stop, next < 0 ? text.length : next);
      stop = next < 0 ? text.length : next + 1;
      if ((dashed ? line.trim() : line) === delimiter || next < 0) break;
    }
  }
  return stop;
}

// The end of the `$(...)` that opens just before `from`: the index after its closing parenthesis, or the end of `text`. Quotes, with the `escape` character of the shell, and heredoc bodies inside it are skipped.
function substitutionEnd(text, from, escape) {
  let depth = 1;
  let i = from;
  const heredocs = [];
  while (i < text.length && depth > 0) {
    const ch = text[i];
    i += 1;
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === "'" || ch === '"') {
      while (i < text.length && text[i] !== ch) i += ch === '"' && text[i] === escape ? 2 : 1;
      i += 1;
    } else if (ch === '<' && text[i] === '<' && text[i + 1] !== '<') {
      const opening = heredocOpening(text, i - 1);
      if (opening) heredocs.push(opening.heredoc);
      i += 1 + (opening?.length ?? 0);
    } else if (ch === '\n') i = afterHeredocs(text, i, heredocs);
  }
  return i;
}

// The `gh` commands of `command` as `{ args, cd }`: their words with quoted text kept (`tokenize` masks it, and a stated reason needs it), and the directories that earlier `cd` commands of the same shell moved to.
// One reader decides what a command is, so a comment, a heredoc body, `gh.exe` or a path to `gh` cannot shift one command's options onto another. A `$(...)` stays whole in its word and its commands are read too.
// In the `powershell` reading a backslash is an ordinary character and a backtick escapes. `at` is where the word of `gh` starts in `command`.
function ghCommandsOf(command, powershell) {
  const escape = powershell ? '`' : '\\';
  const found = [];
  const scan = (text, outer, offset) => {
    // The directories by parenthesis depth: a subshell starts in its parent's directory and a `cd` inside it does not outlive it.
    const levels = [[...outer]];
    const heredocs = [];
    let i = 0;
    let words = [];
    let starts = [];
    let word;
    let start;
    const push = () => {
      if (word !== undefined) {
        words.push(word);
        starts.push(start);
      }
      word = undefined;
      start = undefined;
    };
    const add = (piece) => {
      start ??= offset + i;
      word = (word ?? '') + piece;
    };
    const addDynamic = (piece) => add(piece + DYNAMIC);
    const end = () => {
      push();
      const { name, args } = commandOf(words);
      if (name === 'gh') found.push({ at: starts[words.length - args.length - 1], args, cd: [...levels.at(-1)] });
      else if (CD_COMMANDS.has(name)) levels.at(-1).push(cdTarget(args));
      words = [];
      starts = [];
    };
    const substitution = (from) => {
      const stop = substitutionEnd(text, from + 2, escape);
      addDynamic(text.slice(from, stop));
      scan(text.slice(from + 2, stop - 1), levels.at(-1), offset + from + 2);
      return stop;
    };
    while (i < text.length) {
      const ch = text[i];
      if (ch === "'") {
        const close = text.indexOf("'", i + 1);
        add(text.slice(i + 1, close < 0 ? text.length : close));
        i = close < 0 ? text.length : close + 1;
      } else if (ch === '"') {
        add('');
        for (i += 1; i < text.length && text[i] !== '"';) {
          // The shell drops a backslash before a newline inside double quotes; the scanner does not model that, so the word is unresolved.
          if (text[i] === '$' && text[i + 1] === '(') i = substitution(i);
          else if (text[i] === escape && text[i + 1] === '\n') {
            addDynamic('');
            i += 2;
          } else if (powershell && text[i] === escape) {
            addDynamic(text[i + 1] ?? '');
            i += 2;
          } else if (!powershell && text[i] === escape && '"\\$`'.includes(text[i + 1] ?? '')) {
            add(text[i + 1]);
            i += 2;
          } else {
            // A variable or a backtick substitution: the shell decides the text.
            (text[i] === '`' || (text[i] === '$' && EXPANDS.test(text[i + 1] ?? '')) ? addDynamic : add)(text[i]);
            i += 1;
          }
        }
        i += 1;
      } else if (ch === '$' && text[i + 1] === '(') i = substitution(i);
      else if (powershell && ch === '\\') {
        // The mark keeps a directory with a backslash unresolved without a drive letter, as in the Bash reading.
        addDynamic(ch);
        i += 1;
      } else if (
        ch === '\\' &&
        DRIVE_PATH.test(word ?? '') &&
        /^\\[ \t]*(?:$|&&|&(?!\S)|[\r\n;|)])/u.test(text.slice(i, i + 200)) &&
        CD_COMMANDS.has(commandOf(words).name)
      ) {
        // The separator that ends the Windows path of a `cd` escapes neither the space nor the operator after it.
        addDynamic(ch);
        i += 1;
      } else if (ch === escape && text[i + 1] !== '\n') {
        addDynamic(ch + (text[i + 1] ?? ''));
        i += 2;
      } else if (ch === '#' && word === undefined) while (i < text.length && text[i] !== '\n') i += 1;
      else if (ch === escape && text[i + 1] === '\n') i += 2;
      else if (ch === '<' && text[i + 1] === '<' && text[i + 2] !== '<' && heredocOpening(text, i)) {
        const opening = heredocOpening(text, i);
        heredocs.push(opening.heredoc);
        i += 2 + opening.length;
      } else if (ch === '\n') {
        end();
        i = afterHeredocs(text, i + 1, heredocs);
      } else if (ch === '(') {
        end();
        levels.push([...levels.at(-1)]);
        i += 1;
      } else if (ch === ')') {
        end();
        if (levels.length > 1) levels.pop();
        i += 1;
      } else {
        if (/\s/u.test(ch)) push();
        else if (/[;&|]/u.test(ch)) end();
        else if (
          /[`*?[]/u.test(ch) ||
          (ch === '~' && word === undefined) ||
          (ch === '$' && EXPANDS.test(text[i + 1] ?? ''))
        )
          addDynamic(ch);
        else add(ch);
        i += 1;
      }
    }
    end();
  };
  scan(command, [], 0);
  return found;
}

// A backslash before a character that only Bash would escape: a quote, a `$`, an operator, a closing parenthesis, a line end or an apostrophe. The `'\''` of Bash does not count: there the second reading would only expose quoted text.
const READ_TWICE = /\\(?:["$;&|)]|\r?\n)|(?<!')\\'/u;
// On Windows the text does not tell whether Bash or PowerShell runs it, so it is read both ways: a command that both readings have is the one of Bash, and those that only PowerShell has, because Bash would escape a quote or an operator after a backslash, come after.
function ghCommands(command, platform) {
  const bash = ghCommandsOf(command, false);
  if (platform !== 'win32' || !READ_TWICE.test(command)) return bash;
  const known = new Set(bash.map(({ at }) => at));
  return [...bash, ...ghCommandsOf(command, true).filter(({ at }) => !known.has(at))];
}

/** The `gh pr create` (or its alias `new`) and `gh pr merge` commands of `command`, in order, as `{ operation, cd }`; `cd` lists the directories earlier `cd` commands moved to. On the `win32` `platform` the command is also read as PowerShell. */
export const ghPullRequests = (command, platform) =>
  ghCommands(command, platform).flatMap(({ args, cd }) => {
    const { index } = ghGlobalFlags(args);
    if (args[index] !== 'pr') return [];
    // `gh` also takes its `--repo` flag between `pr` and the operation.
    const rest = args.slice(index + 1);
    const operation = rest[ghGlobalFlags(rest).index];
    return ['create', 'new', 'merge'].includes(operation) ? [{ operation, cd }] : [];
  });

/** The `gh pr create` commands of `command`, in order, with their options and `cd`. */
const ghCreates = (command, platform) =>
  ghCommands(command, platform).flatMap(({ args, cd }) => {
    const options = ghPrCreate(args);
    return options ? [{ ...options, cd }] : [];
  });

/** The integration commands of `command` as `{ kind, root, dir, remote, base, branch, refs, create }`; `refs` are the heads they publish or merge, resolved later against the checkout's HEAD; `create` holds the options of a `gh pr create`. */
async function integrationsIn(command, cwd, git, platform) {
  const entries = [];
  for (const segment of tokenize(command)) {
    if (segment.git?.subcommand === 'merge') {
      entries.push({
        kind: 'git merge',
        operands: mergeOperands(segment.git.args),
        remote: 'origin',
        dir: targetDir(cwd, segment),
      });
    } else if (segment.git?.subcommand === 'push') {
      const push = parsePush(segment.git.args);
      if (push !== undefined)
        entries.push({ kind: 'git push', operands: push.refspecs, remote: push.remote, dir: targetDir(cwd, segment) });
    }
  }
  for (const create of ghCreates(command, platform)) {
    entries.push({
      kind: 'gh pr create',
      operands: create.forked ? [] : [create.head ?? 'HEAD'],
      remote: 'origin',
      dir: targetDir(cwd, { cd: create.cd, git: { dirs: [] } }),
      create,
    });
  }
  const found = [];
  for (const { kind, operands, remote, dir, create } of entries) {
    if (dir === undefined) continue;
    const top = await git(['rev-parse', '--show-toplevel'], dir);
    if (top.exitCode !== 0) continue;
    const root = top.stdout.trim();
    const base = await resolveBaseBranch((argv) => git(argv, root), remote);
    const current = await git(['symbolic-ref', '--short', '-q', 'HEAD'], root);
    const branch = current.exitCode === 0 ? current.stdout.trim() : undefined;
    let refs = operands;
    if (kind === 'git push') refs = pushedRefs(operands, base, branch);
    else if (kind === 'gh pr create' && operands[0] === 'HEAD' && (branch === undefined || branch === base)) refs = [];
    found.push({ kind, root, dir, remote, base, branch, refs: refs.filter((ref) => !ref.startsWith('-')), create });
  }
  return found;
}

// The selected state and gate mode from the setup record on `ref`: `.isswf` when its project-setup.md exists there, else `.factory`; undefined when the ref has neither.
async function readSetupAt(root, ref, git) {
  for (const state of STATE_DIRECTORIES) {
    const shown = await git(['show', `${ref}:${state}/project-setup.md`], root);
    if (shown.exitCode === 0) return { state, mode: MODE_LINE.exec(shown.stdout)?.[1] ?? 'observe' };
  }
  return undefined;
}

// The base ref decides, so a commit of the branch under review cannot change the rule it is judged by; HEAD answers only when the base ref is missing.
// A repository with no state directory at the base ref nor at HEAD does not use isSWF, so the gate is off for it.
async function readSetup(root, baseRef, git) {
  const found = (await readSetupAt(root, baseRef, git)) ?? (await readSetupAt(root, 'HEAD', git));
  if (found) return found;
  for (const ref of [baseRef, 'HEAD']) {
    for (const state of STATE_DIRECTORIES) {
      if ((await git(['cat-file', '-e', `${ref}:${state}`], root)).exitCode === 0)
        return { state: '.factory', mode: 'observe' };
    }
  }
  return { state: '.factory', mode: 'off' };
}

// The initiatives open on `baseRef`: a remote-tracking branch `<remote>/initiative/<ID>` whose plan on the base ref uses the initiative-branch flow and has a job that is not completed.
// A branch left behind by a closed initiative, and a plan that is missing or does not parse, count as not open.
async function openInitiatives(root, remote, baseRef, state, git) {
  const prefix = `refs/remotes/${remote}/initiative/`;
  const listed = await git(['for-each-ref', '--format=%(refname)', prefix], root);
  if (listed.exitCode !== 0) return [];
  const open = [];
  for (const ref of listed.stdout.split('\n')) {
    const id = ref.slice(prefix.length);
    if (!ref.startsWith(prefix) || !INITIATIVE_ID.test(id)) continue;
    const plan = await git(['show', `${baseRef}:${state}/initiatives/${id}/plan.md`], root);
    if (plan.exitCode !== 0) continue;
    try {
      if (
        planIntegration(plan.stdout) === 'initiative-branch' &&
        parsePlan(plan.stdout).some((job) => stateOf(job) !== 'completed')
      )
        open.push(id);
    } catch {
      /* A plan that does not parse is not open. */
    }
  }
  return open;
}

// The host, owner and repository (lower case) that a remote URL or a `--repo` value names; the host is undefined for `OWNER/REPO` and for a local path, and the result is undefined for text naming no repository.
function destinationOf(text, isRemote) {
  let rest = text
    .trim()
    .replace(/\/+$/u, '')
    .replace(/\.git$/u, '');
  const url = /^[a-z][a-z0-9+.-]*:\/\/(?:[^/@]*@)?([^/:]*)(?::\d*)?\/(.*)$/iu.exec(rest);
  // `git@host:owner/repo`; a single letter before the colon is a Windows drive.
  const scp = url || !isRemote ? undefined : /^(?:[^@/\s]+@)?([^:/\s]{2,}):(?!\/\/)(.*)$/u.exec(rest);
  const named = url ?? scp;
  let host;
  if (named) [, host, rest] = named;
  const parts = rest.replaceAll('\\', '/').split('/').filter(Boolean);
  if (!named && !isRemote && parts.length === 3) host = parts.shift();
  if (parts.length < 2 || (!named && !isRemote && parts.length > 2)) return undefined;
  return { host: host?.toLowerCase(), owner: parts.at(-2).toLowerCase(), repo: parts.at(-1).toLowerCase() };
}

// Whether `gh pr create` targets the repository of `remote`: without `--repo` it does; a named one must have the remote's owner and repository, and its host when it names one. A remote that cannot be read, or a name that is no repository, is not this rule's business.
async function targetsRemote(root, remote, repo, git) {
  if (repo === undefined) return true;
  const url = await git(['remote', 'get-url', remote], root);
  if (url.exitCode !== 0) return false;
  const named = destinationOf(repo, false);
  const actual = destinationOf(url.stdout, true);
  return (
    named !== undefined &&
    actual !== undefined &&
    named.owner === actual.owner &&
    named.repo === actual.repo &&
    (named.host === undefined || named.host === actual.host)
  );
}

// The file a body option names, resolved against `dir` with the host's path rules, or undefined when the command does not name a file it can resolve: standard input (`-`), or on Windows a path relative to a drive's own directory (`C:x`).
function bodyPath(file, dir, platform) {
  if (file === '-') return undefined;
  if (platform !== 'win32') return file.startsWith('/') ? file : `${dir}/${file}`;
  const path = file.replaceAll('\\', '/');
  if (/^[A-Za-z]:(?!\/)/u.test(path)) return undefined;
  return /^(?:[A-Za-z]:)?\//u.test(path) ? path : `${dir}/${path}`;
}

// Whether the effective pull request text of `create` has a stated reason, in a `--body` or in a `--body-file` read relative to `dir` with a size limit; `ghPrCreate` leaves out a body the command text does not establish, which is no declaration.
async function declaresReason({ body }, dir, read, platform) {
  if (body === undefined) return false;
  let text = body.value;
  if (body.kind === 'file') {
    const path = bodyPath(body.value, dir, platform);
    if (path === undefined) return false;
    try {
      text = await read(path, BODY_LIMIT);
    } catch {
      return false;
    }
  }
  return typeof text === 'string' && text.length <= BODY_LIMIT && DECLARATION.test(text);
}

// The verification stamp store under the common git directory, or undefined when Git cannot name it.
async function stampStore(root, git) {
  const common = await git(['rev-parse', '--git-common-dir'], root);
  if (common.exitCode !== 0) return undefined;
  const dir = common.stdout.trim();
  return /^(?:[A-Za-z]:|[\\/])/u.test(dir) ? dir : `${root}/${dir}`;
}

// The stored stamp for `sha`, or undefined when the store holds none, an unreadable one, or one that names another commit.
async function storedStamp(store, sha, read) {
  try {
    const stamp = JSON.parse(await read(`${store}/${STAMP_DIRECTORY}/${sha}.json`));
    return stamp?.candidate === sha && STAMP_TIERS.has(stamp.tier) && Array.isArray(stamp.checks) ? stamp : undefined;
  } catch {
    return undefined;
  }
}

// The commit `isswf-verify --tier job` without `--base` selects checks against at `sha`: the merge base with the configured base branch's ref, which is also what a stamp records as its `base`. Undefined when it does not resolve or a fault answers; a stamp cannot be checked for admission without it.
async function admitBaseOf(root, sha, git) {
  try {
    const branch = await resolveBaseBranch((argv) => git(argv, root));
    const merged = await git(['merge-base', sha, baseBranchRef(branch)], root);
    const base = merged.stdout.trim();
    return merged.exitCode === 0 && COMMIT_SHA.test(base) ? base : undefined;
  } catch {
    return undefined;
  }
}

// The paths that differ between two commits outside the state's initiatives directory, or undefined when the trees cannot be compared. An empty list
// is two code-identical trees. The runner's Git may carry settings that hide committed differences (a submodule ignore setting) or make pathspecs
// literal (`isswf-integrate` runs with GIT_LITERAL_PATHSPECS=1), so the comparison asks for the full changed-path list with submodule changes forced
// on and filters the initiatives directory in code. A fault, such as a truncated answer from the host adapter, is no comparison: undefined never matches.
async function codeDifference(root, state, one, other, git) {
  try {
    const diff = await git(
      ['diff-tree', '-r', '--name-only', '--no-renames', '--ignore-submodules=none', '-z', one, other],
      root,
    );
    if (diff.exitCode !== 0) return undefined;
    return diff.stdout.split('\0').filter((path) => path !== '' && !path.startsWith(`${state}/initiatives/`));
  } catch {
    return undefined;
  }
}

// Whether the base a stamp recorded is known, resolves, and is identical in code (outside the initiatives directory) to the commit's own base.
// A comparison fault is no match, so the missing-stamp decision and the rest of the gate keep applying.
async function stampBaseMatches(root, state, stamp, admitBase, git) {
  try {
    if (typeof stamp.base !== 'string' || !COMMIT_SHA.test(stamp.base)) return false;
    const resolved = await git(['rev-parse', '--verify', '-q', `${stamp.base}^{commit}`], root);
    if (resolved.exitCode !== 0) return false;
    const recorded = resolved.stdout.trim();
    if (recorded === admitBase) return true;
    const difference = await codeDifference(root, state, recorded, admitBase, git);
    return difference !== undefined && difference.length === 0;
  } catch {
    return false;
  }
}

// Whether the commit's own stamp admits it: the stamp must record a base that is known and identical in code to the commit's own base.
async function ownStampAdmits(root, state, commit, git, read) {
  const store = await stampStore(root, git);
  if (store === undefined) return false;
  const stamp = await storedStamp(store, commit, read);
  if (stamp === undefined) return false;
  const admitBase = await admitBaseOf(root, commit, git);
  return admitBase !== undefined && (await stampBaseMatches(root, state, stamp, admitBase, git));
}

// Whether a stamp for another commit admits `commit`: its tree outside the initiatives directory is identical to the commit's, and its recorded base is known and identical in code to the commit's own base. A stamp whose base is unknown admits nothing.
async function equivalentStampAdmits(root, state, commit, git, read, list) {
  if (list === undefined) return false;
  const store = await stampStore(root, git);
  if (store === undefined) return false;
  let names;
  try {
    names = await list(`${store}/${STAMP_DIRECTORY}`);
  } catch {
    return false;
  }
  const admitBase = await admitBaseOf(root, commit, git);
  if (admitBase === undefined) return false;
  for (const name of Array.isArray(names) ? names : []) {
    const sha = /^([0-9a-f]{40})\.json$/u.exec(String(name))?.[1];
    if (sha === undefined || sha === commit) continue;
    const stamp = await storedStamp(store, sha, read);
    if (stamp === undefined || !(await stampBaseMatches(root, state, stamp, admitBase, git))) continue;
    const difference = await codeDifference(root, state, sha, commit, git);
    if (difference !== undefined && difference.length === 0) return true;
  }
  return false;
}

/**
 * Whether the verification stamp store covers `commit`, by the rule the gate applies to a head: its own stamp, or the stamp of a commit identical in code outside the state's initiatives directory.
 * Resolves to `stamped`, `unstamped`, or `unreadable` when the store or the commit's default base cannot be resolved, so the caller does not mistake an unanswered lookup for a missing stamp.
 */
export async function stampCoverage(root, state, commit, git, read, list) {
  if ((await stampStore(root, git)) === undefined || (await admitBaseOf(root, commit, git)) === undefined)
    return 'unreadable';
  if (await ownStampAdmits(root, state, commit, git, read)) return 'stamped';
  return (await equivalentStampAdmits(root, state, commit, git, read, list)) ? 'stamped' : 'unstamped';
}

/** The first commit that needs a stamp and has none on the first-parent history of `sha` above `baseRef`, or undefined when the head is covered. A stamp also covers a commit whose tree outside the state's initiatives directory is identical to the stamped commit's, when the base the stamp's checks were selected against is identical in code to the commit's own base; a stamp without a resolvable base covers nothing. `list(dir)` names a directory's entries when the caller passes it, and without it only a commit's own stamp is consulted. */
export async function unstampedCommit(root, sha, baseRef, state, git, read, list) {
  const onBase = await git(['merge-base', '--is-ancestor', sha, baseRef], root);
  if (onBase.exitCode === 0) return undefined;
  const walk = await git(
    [
      'rev-list',
      '--first-parent',
      ...(onBase.exitCode === 1 ? [sha, '--not', baseRef] : ['-n', String(WALK_LIMIT), sha]),
    ],
    root,
  );
  if (walk.exitCode !== 0) return undefined;
  for (const commit of walk.stdout.split('\n').filter(Boolean)) {
    if (await ownStampAdmits(root, state, commit, git, read)) return undefined;
    const line = await git(['rev-list', '--parents', '-n', '1', commit], root);
    if (line.exitCode !== 0) return undefined;
    const [, ...parents] = line.stdout.trim().split(' ');
    // A merge of the base brings in code that is already integrated, so it counts by what it adds beyond its parents; any other merge brings in the code of every parent.
    let ofBase = parents.length > 1;
    for (const parent of parents.slice(1))
      ofBase &&= (await git(['merge-base', '--is-ancestor', parent, baseRef], root)).exitCode === 0;
    let changed;
    if (ofBase) {
      try {
        changed = await commitOwnPaths((argv) => git(argv, root), commit, parents);
      } catch {
        return undefined;
      }
    } else {
      // The committed entries of the head, with submodule ignore settings not honored: a changed gitlink is a code difference too.
      const listed = await git(
        ['diff-tree', '-r', '--root', '--name-only', '--no-commit-id', '-z', '-m', '--ignore-submodules=none', commit],
        root,
      );
      if (listed.exitCode !== 0) return undefined;
      changed = listed.stdout.split('\0').filter(Boolean);
    }
    // A records-only commit needs no stamp of its own when the code commit below it has one; its code state is that commit's, so an equivalent stamp applies there too.
    if (changed.every((path) => path.startsWith(`${state}/initiatives/`))) continue;
    if (await equivalentStampAdmits(root, state, commit, git, read, list)) return undefined;
    return commit;
  }
  return undefined;
}

/**
 * Warns about, or refuses, an integration command whose branch head has no verification stamp, before it runs: `git merge <branch>`, a `git push` of a branch other than
 * the base, and `gh pr create`. The stamp is the file `isswf-verify --tier job` writes for a clean run at that commit in which every check selected by the diff against the default base passed. A head that is already on
 * `<remote>/<base>` is integrated; a records-only head is covered by the stamp of the first commit below it that changes anything but work records, and a merge of the base counts only by what it adds beyond its parents.
 * The mode is the `- Integration gate: off|observe|enforce` line of the selected state's `project-setup.md` on `<remote>/<base>`, or at HEAD when that ref is missing (a missing line is `observe`): `observe` returns a
 * `note` for the caller to show after the run, `enforce` a `deny`. It fails open on a git fault: this guard enforces a process rule, not an authority.
 * `git(argv, cwd)` resolves to `{ exitCode, stdout }`; `read(path, limit)` resolves to a file's text or rejects, and a body file is read with a `limit` in bytes that the caller honours by rejecting a larger file or one that is not a regular file.
 * `platform` (`win32` or another `process.platform` name) selects the path rules for a body file; without it a drive-letter `cwd` means Windows.
 * `list(dir)` names a directory's entries when the caller passes it, so the stamp lookup can enumerate the store; without it only a commit's own stamp is consulted.
 * A `git push` also reports commits no recorded review covers when the caller passes `coverage({ root, head, base, baseRef })`, which resolves to those commit SHAs (both hosts pass `gateCoverage` from
 * isswf-handoff-coverage-core.mjs); a caller without it checks stamps only.
 */
export async function checkIntegrationGate({ command, cwd, git, read, list, coverage, platform }) {
  try {
    // A Windows host names its platform; a drive-letter directory says so when it does not.
    const host = platform ?? (/^[A-Za-z]:[\\/]/u.test(cwd) ? 'win32' : undefined);
    const problems = [];
    const unreviewed = [];
    const outside = [];
    for (const { kind, root, dir, remote, base, branch, refs, create } of await integrationsIn(
      command,
      cwd,
      git,
      host,
    )) {
      if (!refs.length && !create) continue;
      const baseRef = `${remote}/${base}`;
      const { state, mode } = await readSetup(root, baseRef, git);
      if (mode === 'off') continue;
      if (create && (await targetsRemote(root, remote, create.repo, git))) {
        const open = await openInitiatives(root, remote, baseRef, state, git);
        const fromOpen = !create.forked && open.includes(/^initiative\/(.+)$/u.exec(create.head ?? branch ?? '')?.[1]);
        if (open.length && !fromOpen && !(await declaresReason(create, dir, read, host))) outside.push({ open, mode });
      }
      for (const ref of refs) {
        const resolved = await git(['rev-parse', '--verify', '-q', `${ref}^{commit}`], root);
        if (resolved.exitCode !== 0) continue;
        const missing = await unstampedCommit(root, resolved.stdout.trim(), baseRef, state, git, read, list);
        if (missing !== undefined && !problems.some((problem) => problem.sha === missing))
          problems.push({ kind, sha: missing, mode });
        if (kind !== 'git push' || coverage === undefined) continue;
        for (const sha of await unreviewedCommits({ coverage, git, root, head: resolved.stdout.trim(), baseRef })) {
          if (!unreviewed.some((item) => item.sha === sha)) unreviewed.push({ sha, mode });
        }
      }
    }
    if (!problems.length && !unreviewed.length && !outside.length) return {};
    const reasons = [];
    for (const { open } of outside)
      reasons.push(
        `Pull request outside the open ${open.length > 1 ? 'initiatives' : 'initiative'} ${open.map((id) => `${id} (branch initiative/${id})`).join(', ')}: open it from the initiative branch (\`--head initiative/<ID>\`), or add the line \`Outside initiative: <reason>\` with the reason to its body, as literal quoted text or a literal quoted \`--body-file\` path, not through a substitution, variable, backslash or standard input.`,
      );
    if (problems.length)
      reasons.push(
        `No verification stamp for ${problems.map(({ kind, sha }) => `${kind}: ${sha.slice(0, 7)}`).join('; ')}. Run \`node <factory-root>/tools/isswf-verify.mjs --project <project> --tier job\` without \`--base\` on a clean tree at that commit, which writes the stamp when the checks selected by the diff pass, then repeat the command.`,
      );
    if (unreviewed.length)
      reasons.push(
        `Unreviewed commits: ${unreviewed.map(({ sha }) => sha.slice(0, 7)).join(', ')}. Run \`node <factory-root>/tools/isswf-handoff.mjs coverage --project <project>\`, obtain a delta review of them and record it, then repeat the command.`,
      );
    const all = [...problems, ...unreviewed, ...outside];
    if (all.some((problem) => problem.mode === 'enforce'))
      return {
        deny: `isSWF integration gate: refused. ${reasons.join(' ')} This is a process rule, not a retry signal: do not rephrase the command to get past it.`,
      };
    return {
      note: `isSWF integration gate (observe): the command ran, and enforce mode would refuse it. ${reasons.join(' ')}`,
    };
  } catch {
    return {};
  }
}

/** The commits of `head` above the base that no recorded review covers, from the injected `coverage({ root, head, base, baseRef })`; none when the base or the check cannot be read. */
async function unreviewedCommits({ coverage, git, root, head, baseRef }) {
  try {
    const from = await git(['merge-base', head, baseRef], root);
    if (from.exitCode !== 0) return [];
    return await coverage({ root, head, base: from.stdout.trim(), baseRef });
  } catch {
    return [];
  }
}
