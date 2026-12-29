// The locked installs a project declares in `<state>/project-guards.json`, and the command guard verdict that allows them.
// No Node imports: the Claude hooks module shares it. `git(argv, cwd)` gives `{ exitCode, stdout }` and is the only way it reads the machine.
import { BASE_BRANCH_CONFIG, baseBranchRef, resolveBaseBranch } from './isswf-base-branch.mjs';
import { resolveDir, samePath, targetDir } from './isswf-branch-guard-core.mjs';
import { acquires, checkCommand, denyText, packageRefusal, tokenize } from './isswf-command-core.mjs';
import { parseProjectGuards, PROJECT_GUARDS_FILE } from './isswf-gate-tamper-core.mjs';

// isSWF's own installs, which the guard allows in every project; a refusal names each one only where the base locks it.
const TOOLING = ['tooling/quality', 'tooling/host-tests'];
const STATE_DIRECTORIES = ['.isswf', '.factory'];
// Commands that can move the shell to a directory the segments do not record: a stack, a wrapper of `cd`, or text run in the same shell.
const DIRECTORY_COMMANDS_UNTRACKED = new Set([
  'popd',
  'pop-location',
  'builtin',
  'eval',
  'source',
  '.',
  'invoke-expression',
  'iex',
]);
// An output redirection, which may follow a declared command; alone, it takes the next word as its target. PowerShell's `*>` is not
// one here: in a POSIX shell the `*` is a word of its own, every file name in the directory, and the segments do not say which shell runs.
const OUTPUT_REDIRECTION = /^(?:\d*|&)(?:>>?|>&|&>|>\|)[^<]*$/u;
const OUTPUT_REDIRECTION_ALONE = /^(?:\d*|&)(?:>>?|>&|&>|>\|)$/u;
// What may stand before and after a declared command. Any other operator, such as the `(` of `$(...)` or the `{` of a
// brace expansion, gives the shell more words for the same command.
const BEFORE = new Set([undefined, ';', '&&', '||', '|', '&', '(', '{']);
const AFTER = new Set([undefined, ';', '&&', '||', '|', '&', ')']);

/**
 * The `lockedInstalls` of the base branch of the repository that holds `dir`, read from the remote-tracking ref of the base branch (`resolveBaseBranch`), else
 * from the local branch, never from a working tree: `{ installs, tooling, branch, ref, problem, noBase }`. `tooling` lists the isSWF
 * installs whose lockfile the base holds. `problem` says why the declaration cannot be read; `installs` is then empty.
 * `noBase` marks a repository where neither ref exists.
 */
export async function readDeclaration({ git, dir }) {
  const found = { installs: [], tooling: [], branch: undefined, ref: undefined, problem: undefined, noBase: false };
  const run = async (argv) => {
    const result = await git(argv, dir);
    if (result.exitCode !== 0) throw Error(`\`git ${argv.join(' ')}\` failed`);
    return result.stdout;
  };
  try {
    found.branch = await resolveBaseBranch((argv) => git(argv, dir));
    const refs = [baseBranchRef(found.branch), `refs/heads/${found.branch}`];
    let commit;
    for (const ref of refs) {
      const result = await git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], dir);
      if (result.exitCode !== 0 || !result.stdout.trim()) continue;
      [found.ref, commit] = [ref, result.stdout.trim()];
      break;
    }
    if (commit === undefined) {
      found.noBase = true;
      found.problem = `neither ${refs.join(' nor ')} exists; set ${BASE_BRANCH_CONFIG} to the base branch`;
      return found;
    }
    const files = STATE_DIRECTORIES.map((state) => `${state}/${PROJECT_GUARDS_FILE}`);
    const locks = TOOLING.map((name) => `${name}/package-lock.json`);
    // Replace refs are local, so they are not followed: they would show another content than the base holds.
    const listed = await run([
      '--no-replace-objects',
      'ls-tree',
      '-z',
      '--full-tree',
      commit,
      '--',
      ...files,
      ...locks,
    ]);
    const entries = listed
      .split('\0')
      .filter(Boolean)
      .map((entry) => /^(\d+) \w+ ([0-9a-f]+)\t(.*)$/su.exec(entry))
      .filter(Boolean)
      .map(([, mode, oid, path]) => ({ mode, oid, path }));
    found.tooling = TOOLING.filter((name) => entries.some(({ path }) => path === `${name}/package-lock.json`));
    const declared = entries.filter(({ path }) => files.includes(path));
    if (declared.length > 1) throw Error(`${files.join(' and ')} both exist in ${found.ref}; keep one`);
    if (!declared.length) return found;
    const [{ mode, oid, path }] = declared;
    if (mode !== '100644' && mode !== '100755') throw Error(`${path} in ${found.ref} is not a regular file`);
    const source = await run(['--no-replace-objects', 'cat-file', 'blob', oid]);
    try {
      found.installs = parseProjectGuards(source).lockedInstalls;
    } catch (error) {
      throw Error(`${path} in ${found.ref}: ${error.detail ?? error.message}`);
    }
  } catch (error) {
    found.problem = error.message;
  }
  return found;
}

const declaredNote = ({ installs, problem, branch, ref }) => {
  if (problem !== undefined)
    return `The installs this project declares could not be read, so none is allowed: ${problem}.`;
  if (installs.length)
    return `The installs this project declares in ${ref} are ${installs.map((command) => `\`${command}\``).join(', ')}: run one exactly as written, at the root of a checkout of this repository.`;
  return `This project declares no locked install. To declare one, add \`"lockedInstalls": ["<exact command>"]\` to \`${PROJECT_GUARDS_FILE}\` in its state directory (\`.isswf/\` or \`.factory/\`) on the base branch \`${branch}\` (<factory-root>/docs/en/guards.md, "Declared locked installs").`;
};

// A command of the line that hides the directory is why a declared command, typed exactly, is still refused.
const untrackedNote = (command, { installs }) => {
  const hiding = installs.length
    ? tokenize(command).find((segment) => DIRECTORY_COMMANDS_UNTRACKED.has(segment.command))?.command
    : undefined;
  return hiding === undefined
    ? ''
    : ` This line has \`${hiding}\`, which hides the directory it runs in, so no declared command is allowed in it: run a declared command without it, and declare the program by its path instead of activating an environment (<factory-root>/docs/en/guards.md, "Declared locked installs").`;
};

const toolingNote = (tooling) =>
  tooling.length
    ? ` Also allowed: ${tooling.map((name) => `\`npm ci --prefix ${name} --ignore-scripts\``).join(' and ')}.`
    : '';

// Whether the segment's words are a declared command, as typed and alone, apart from output redirections.
function isDeclared({ raw, before, after }, installs) {
  if (!BEFORE.has(before) || !AFTER.has(after)) return false;
  return installs.some((command) => {
    const words = command.split(' ');
    if (!words.every((word, i) => raw[i] === word)) return false;
    for (let i = words.length; i < raw.length; i++) {
      if (!OUTPUT_REDIRECTION.test(raw[i])) return false;
      if (OUTPUT_REDIRECTION_ALONE.test(raw[i]) && ++i >= raw.length) return false;
    }
    return true;
  });
}

// The root of the checkout that holds `dir` and the Git directory its linked worktrees share.
async function checkoutAt(git, dir) {
  const result = await git(['rev-parse', '--show-toplevel', '--show-prefix', '--git-common-dir'], dir);
  if (result.exitCode !== 0) return undefined;
  const [top, prefix, common] = result.stdout.split('\n').map((line) => line.replace(/\r$/u, ''));
  if (!top || common === undefined) return undefined;
  const here = resolveDir(top, prefix || '.');
  return { atRoot: prefix === '', common: resolveDir(here, common) };
}

/**
 * The verdict of the command guard for a shell `command` run in `cwd`, as `{ deny }` or `{}`. A command that fetches packages is
 * allowed when each part that does is a command the base declares, typed exactly and run at the root of a checkout of the repository
 * of `cwd`. The declaration is read only for such a command. `toNative` maps a directory as the shell spells it to one `git` can open.
 */
export async function guardShellCommand(command, { cwd, git, toNative = (dir) => dir }) {
  let refusal;
  try {
    refusal = checkCommand(command);
  } catch {
    // A fault in the rules allows the command, as `guardCommand` does.
    return {};
  }
  if (refusal === undefined) return {};
  if (refusal.rule !== 'package-acquisition') return { deny: denyText(refusal) };
  let declaration = { installs: [], tooling: [], problem: 'the checkout could not be read' };
  try {
    declaration = await readDeclaration({ git, dir: cwd });
    if (declaration.installs.length) {
      const segments = tokenize(command);
      const untracked = segments.some((segment) => DIRECTORY_COMMANDS_UNTRACKED.has(segment.command));
      const home = await checkoutAt(git, cwd);
      // A declared command is typed as such, so an install inside quotes is never one.
      const hidden = tokenize(command, { nested: true }).some((segment) => segment.nested && acquires(segment));
      let allowed = home !== undefined && !untracked && !hidden;
      for (const segment of allowed ? segments.filter(acquires) : []) {
        const dir = isDeclared(segment, declaration.installs)
          ? targetDir(cwd, { cd: segment.cd, git: { dirs: [] } })
          : undefined;
        const there = dir === undefined ? undefined : await checkoutAt(git, toNative(dir));
        if (!there?.atRoot || !samePath(there.common, home.common)) {
          allowed = false;
          break;
        }
      }
      if (allowed) return {};
    }
  } catch (error) {
    declaration = { ...declaration, installs: [], problem: error.message };
  }
  const note = `${declaredNote(declaration)}${untrackedNote(command, declaration)}${toolingNote(declaration.tooling)}`;
  return { deny: denyText(packageRefusal(note)) };
}
