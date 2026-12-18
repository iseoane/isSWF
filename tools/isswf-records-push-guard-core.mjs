// No Node imports, like isswf-plan-commit-guard-core.mjs: the caller passes a `git` runner (the Claude hooks module builds it from `$.process`, Pi from `execFile`).
import { targetDir } from './isswf-branch-guard-core.mjs';
import { BASE_BRANCH_CONFIG, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { tokenize } from './isswf-command-core.mjs';

// Only a trailing ISO grant date is allowed, so a note such as "(revoked)" can never read as a grant (#466).
export const GRANT_LINE = /^- Records-only direct push: granted(?:[ \t]+\(\d{4}-\d{2}-\d{2}\))?[^\S\n]*$/mu;
const VALUE_OPTIONS = new Set(['--repo', '-o', '--push-option', '--receive-pack', '--exec']);
// These push no branch to the base: a delete, tags, or every branch (which the guard leaves alone).
const SKIPPED_OPTIONS = new Set(['-d', '--delete', '--tags', '--mirror', '--all', '--branches']);
// The name of a retrospective (`.agents/roles/references/retrospective.md`, "Return"): ASCII letters, digits, `.`, `_` and `-`, so no separator, space or other letter case of the extension.
const RETROSPECTIVE_NAME = /^[A-Za-z0-9._-]+\.md$/u;
const PR_PATH = 'open a pull request for this change, or ask the operator to grant records-only direct pushes in the selected state\'s project-setup.md';

// Whether a path has the shape of a retrospective of `state`: a direct Markdown child of its `retrospectives/` directory.
const isRetrospectivePath = (state, path) => path.startsWith(`${state}/retrospectives/`) && RETROSPECTIVE_NAME.test(path.slice(`${state}/retrospectives/`.length));

// The changed retrospectives of `range` that are a regular file on each side that exists; a symlink, a gitlink or an executable file is not.
// A listing that fails or is cut short leaves paths out, and the caller then refuses them.
async function regularRetrospectives(root, state, range, git) {
  const listed = await git(['diff', '--raw', '-z', '--no-renames', range, '--', `${state}/retrospectives`], root);
  const fields = listed.exitCode === 0 ? listed.stdout.split('\0') : [];
  const regular = new Set();
  // Each entry is `:<old mode> <new mode> <old id> <new id> <status>`, then the path.
  for (let index = 0; index + 2 < fields.length; index += 2) {
    const modes = fields[index].slice(1).split(' ').slice(0, 2);
    if (modes.every(mode => mode === '100644' || mode === '000000')) regular.add(fields[index + 1]);
  }
  return regular;
}

/** The remote and the refspecs of a `git push`, or undefined when it is a delete, tags or a mass push. */
export function parsePush(args) {
  const operands = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') { operands.push(...args.slice(index + 1)); break; }
    if (SKIPPED_OPTIONS.has(arg)) return undefined;
    if (VALUE_OPTIONS.has(arg)) { index += 1; continue; }
    if (!arg.startsWith('-')) operands.push(arg);
  }
  return { remote: operands[0] ?? 'origin', refspecs: operands.slice(1) };
}

/** The sources of the refspecs that update `base`; an empty refspec list pushes the current branch, which is `HEAD`. */
function sourcesFor(refspecs, base, current) {
  if (!refspecs.length) return current === base ? ['HEAD'] : [];
  const sources = [];
  for (const refspec of refspecs) {
    const [from, named] = refspec.replace(/^\+/u, '').split(':');
    // A colon-less `HEAD` or `@` updates the current branch; any other colon-less name updates its own branch.
    const to = named ?? (from === 'HEAD' || from === '@' ? current : from);
    if (from && (to === base || to === `refs/heads/${base}`)) sources.push(from);
  }
  return sources;
}

/**
 * Refuses a `git push` to the base branch that carries anything but work records, before it runs: every path of `<remote>/<base>..<source>` must be
 * a work record of the selected state (under `initiatives/`, or a regular-file retrospective), and the selected state's `project-setup.md` on `<remote>/<base>` must record the records-only grant.
 * The state is `.isswf/` when its `project-setup.md` exists on that ref, else the legacy `.factory/`; a missing setup record is no grant.
 * A repository whose `<remote>/<base>` has neither `.isswf/` nor `.factory/` does not use isSWF, so the guard does not apply to it.
 * Both ends are resolved to commits once, so a branch that moves meanwhile does not mix two versions.
 * It fails open on a git fault, except that a retrospective whose file type cannot be read is refused: this guard enforces a process rule, not an authority.
 * `git(argv, cwd)` resolves to `{ exitCode, stdout }`.
 */
export async function checkRecordsPush({ command, cwd, git }) {
  try {
    for (const segment of tokenize(command)) {
      if (segment.git?.subcommand !== 'push') continue;
      const push = parsePush(segment.git.args);
      const dir = targetDir(cwd, segment);
      if (push === undefined || dir === undefined) continue;
      const top = await git(['rev-parse', '--show-toplevel'], dir);
      if (top.exitCode !== 0) continue;
      const root = top.stdout.trim();
      const base = configuredBaseBranchFromResult(await git(['config', '--get', BASE_BRANCH_CONFIG], root));
      const head = await git(['symbolic-ref', '--short', '-q', 'HEAD'], root);
      const sources = sourcesFor(push.refspecs, base, head.exitCode === 0 ? head.stdout.trim() : undefined);
      for (const from of sources) {
        const ends = await Promise.all([`${push.remote}/${base}`, from].map(ref => git(['rev-parse', '--verify', '-q', `${ref}^{commit}`], root)));
        if (ends.some(end => end.exitCode !== 0)) continue;
        const [baseCommit, sourceCommit] = ends.map(end => end.stdout.trim());
        const range = `${baseCommit}..${sourceCommit}`;
        const listed = await git(['diff', '--name-only', '-z', '--no-renames', range], root);
        if (listed.exitCode !== 0) continue;
        const setup = await readSetup(root, baseCommit, git);
        if (setup === undefined) continue;
        const others = listed.stdout.split('\0').filter(path => path && !path.startsWith(`${setup.state}/initiatives/`));
        const regular = others.some(path => isRetrospectivePath(setup.state, path)) ? await regularRetrospectives(root, setup.state, range, git) : new Set();
        const offending = others.find(path => !isRetrospectivePath(setup.state, path) || !regular.has(path));
        if (offending !== undefined) return { deny: `isSWF records push guard: git push to ${base} refused. ${offending} is not a work record under ${setup.state}/initiatives/ or a regular Markdown file directly under ${setup.state}/retrospectives/, so the change keeps the pull request path: ${PR_PATH}. This is a process rule, not a retry signal: do not rephrase the command to get past it.` };
        if (!setup.granted) return { deny: `isSWF records push guard: git push to ${base} refused. ${setup.state}/project-setup.md does not record the grant "- Records-only direct push: granted", so even a records-only change keeps the pull request path: ${PR_PATH}. This is a process rule, not a retry signal: do not rephrase the command to get past it.` };
      }
    }
    return {};
  } catch {
    return {};
  }
}

// Whether the setup record on `ref` has the grant line, or undefined when the ref has no such record.
const readGrant = async (root, ref, state, git) => {
  const shown = await git(['show', `${ref}:${state}/project-setup.md`], root);
  return shown.exitCode === 0 ? GRANT_LINE.test(shown.stdout) : undefined;
};

// The selected state and its grant, or undefined when `ref` has no isSWF state directory at all.
async function readSetup(root, ref, git) {
  const hasState = async state => (await git(['cat-file', '-e', `${ref}:${state}`], root)).exitCode === 0;
  if (!(await hasState('.isswf')) && !(await hasState('.factory'))) return undefined;
  const modern = await readGrant(root, ref, '.isswf', git);
  if (modern !== undefined) return { state: '.isswf', granted: modern };
  return { state: '.factory', granted: (await readGrant(root, ref, '.factory', git)) === true };
}
