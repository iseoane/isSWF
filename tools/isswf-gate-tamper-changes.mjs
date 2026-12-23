// What the gate-tamper flags of a job are read from: the branch the job integrates into, the change set measured against it and the paths
// the project declares. `isswf-integrate`, `isswf-review-prepare` and the review handoff judge a job by the flags, so all read them here.
import { parseRawDiff } from './isswf-flow-core.mjs';
import { isTestPath, parseProjectGuards, patchLines, PROJECT_GUARDS_FILE } from './isswf-gate-tamper-core.mjs';
import { planIntegration } from './isswf-plan-core.mjs';

/** The branch an initiative-branch initiative's jobs merge into, as `<remote>/<branch>`. It is not under `ci/**`, whose pushes trigger CI. */
export const initiativeTarget = (initiative, remote) => ({
  branch: `initiative/${initiative}`,
  upstream: `${remote}/initiative/${initiative}`,
});

/** The initiative branch when the plan `planText` states that flow, else undefined: the jobs then merge into the base branch. */
export const integrationTarget = (planText, initiative, remote) =>
  planIntegration(planText) === 'initiative-branch' ? initiativeTarget(initiative, remote) : undefined;

/**
 * `[{ path, deleted, added, removed }]` of the diff from commit `from` to `head`; only a test's content is read, one file at a time.
 * `git(args)` returns the command's stdout.
 */
function jobChanges({ git, head, from }) {
  return parseRawDiff(git(['diff', '--raw', '-z', '--no-renames', '--ignore-submodules=none', from, head])).map(
    ({ path, dstMode }) => {
      const deleted = dstMode === '000000';
      const lines =
        isTestPath(path) && !deleted
          ? patchLines(
              git([
                'diff',
                '--no-color',
                '--no-ext-diff',
                '--no-textconv',
                '--text',
                '-U0',
                '--no-renames',
                from,
                head,
                '--',
                path,
              ]),
            )
          : { added: [], removed: [] };
      return { path, deleted, ...lines };
    },
  );
}

// The declaration as commit `at` holds it. Only a regular file is read; a link or directory in its place is refused like a malformed file.
function guardsAt({ git, stateDir, at, fix }) {
  const file = `${stateDir}/${PROJECT_GUARDS_FILE}`;
  const entry = git(['ls-tree', '-z', at, '--', file]).split('\0')[0];
  try {
    if (!entry) return parseProjectGuards(undefined);
    const blob = /^100(?:644|755) blob ([0-9a-f]+)\t/u.exec(entry)?.[1];
    // Text that is no JSON stands for what is not a regular file.
    return parseProjectGuards(blob ? git(['cat-file', 'blob', blob]) : '');
  } catch (error) {
    if (error.code !== 'project-guards-invalid') throw error;
    throw Object.assign(error, { field: file, detail: `${error.detail} (read at ${at}); ${fix}` });
  }
}

const BASE_FIX =
  'correct it on the base branch, outside the job, then merge the correction into the job branch, through the initiative branch when there is one';
const CANDIDATE_FIX = 'correct it in the job';

/**
 * The paths the project declares, read at `base`, the commit the change is measured from, so a job cannot change the rules that judge it.
 * With `candidate`, a change that touches the file also has its version there parsed, so a malformed one is refused before it reaches the base.
 */
function projectGuards({ git, stateDir, base, candidate, changes = [] }) {
  const guards = guardsAt({ git, stateDir, at: base, fix: BASE_FIX });
  const file = `${stateDir}/${PROJECT_GUARDS_FILE}`;
  if (candidate !== undefined && changes.some(({ path, deleted }) => path === file && !deleted))
    guardsAt({ git, stateDir, at: candidate, fix: CANDIDATE_FIX });
  return guards;
}

/** The changes from the merge base of `head` and `into` to `head`, and the declaration read at that base: `{ changes, guards }`; `checkCandidate` also parses the file at `head`. */
export function judgedChanges({ git, head, into, stateDir, checkCandidate = false }) {
  const base = git(['merge-base', head, into]).trim();
  const changes = jobChanges({ git, head, from: base });
  const candidate = checkCandidate ? head : undefined;
  return { changes, guards: projectGuards({ git, stateDir, base, candidate, changes }) };
}
