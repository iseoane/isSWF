// No Node imports and no `process` access, like the other guard cores: the Claude hooks module and the Pi extension share it.
// The host supplies `read(path)`, which returns a file's text and rejects for a missing file or a directory.
import { resolveDir } from './isswf-branch-guard-core.mjs';

// Claude names the MCP tool `mcp__codegraph__codegraph_explore` (a plugin adds a prefix); Pi names it `codegraph_explore`.
const EXPLORE = /(?:^|__)codegraph_explore$/u;
// A linked worktree's `.git` file points at `<primary>/.git/worktrees/<name>`.
const LINKED = /^(.+)\/\.git\/worktrees\/[^/]+$/u;

/** Whether `tool` is the Codegraph explore tool under either host's name, so a host reads its session directory only for it. */
export const isCodegraphExplore = (tool) => typeof tool === 'string' && EXPLORE.test(tool);

const tryRead = async (read, path) => {
  try {
    return await read(path);
  } catch {
    return undefined;
  }
};

/** `{ worktree, primary }`, the checkouts of the linked worktree that holds `dir`, or `undefined` for a primary checkout, a submodule or a path outside Git. */
async function primaryOf(dir, read) {
  for (let at = dir; ;) {
    const dotGit = `${at === '/' ? '' : at}/.git`;
    if ((await tryRead(read, `${dotGit}/HEAD`)) !== undefined) return undefined;
    const pointer = /^gitdir:\s*(.+?)\s*$/mu.exec((await tryRead(read, dotGit)) ?? '')?.[1];
    if (pointer) {
      // The checkout is named as the file writes it, with only the separators and a trailing slash normalized.
      const gitdir = pointer.replaceAll('\\', '/');
      const absolute = /^(?:\/|[A-Za-z]:\/)/u.test(gitdir) ? gitdir : resolveDir(at, gitdir);
      const primary = LINKED.exec(absolute.replace(/\/$/u, ''))?.[1];
      return primary === undefined ? undefined : { worktree: at, primary };
    }
    const parent = resolveDir(at, '..');
    if (parent === at) return undefined;
    at = parent;
  }
}

/**
 * Decides, before a Codegraph explore call, whether its `projectPath` is inside a linked Git worktree, which has no index:
 * `{ deny }` names the primary checkout to use, `{}` allows. A call with no `projectPath`, a primary checkout, a submodule or a path
 * outside Git is allowed, and so is any fault, because this is a process rule and not an authority. `path` may use `\` or `/`.
 * `usesIsswf(top)`, when the host supplies it, says whether a checkout uses isSWF; a worktree and a primary checkout that both do not are not guarded.
 * @returns {Promise<{ deny?: string }>}
 */
export async function checkCodegraphCall({ tool, input, cwd, read, usesIsswf } = {}) {
  try {
    if (!isCodegraphExplore(tool) || typeof input?.projectPath !== 'string' || typeof cwd !== 'string') return {};
    const found = await primaryOf(resolveDir(cwd, input.projectPath), read);
    if (found === undefined) return {};
    const { worktree, primary } = found;
    if (usesIsswf && !(await usesIsswf(worktree)) && !(await usesIsswf(primary))) return {};
    return {
      deny: `isSWF Codegraph guard: ${input.projectPath} is inside a linked Git worktree, which has no Codegraph index, so the answer would be empty or misleading. Call again with projectPath at the same place in the primary checkout ${primary}. This is a process rule, not a retry signal: do not rephrase the call to get past it.`,
    };
  } catch {
    return {};
  }
}
