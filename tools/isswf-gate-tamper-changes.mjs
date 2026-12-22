// What the gate-tamper flags of a job are read from: the branch the job integrates into and the change set measured against it.
// `isswf-integrate` refuses a job on these flags and `isswf-review-prepare` asks the reviewer to name them, so both read them here.
import { parseRawDiff } from './isswf-flow-core.mjs';
import { isTestPath, patchLines } from './isswf-gate-tamper-core.mjs';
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
 * `[{ path, deleted, added, removed }]` of the diff from the merge base of `head` and `into` to `head`; only a test's content is read, one
 * file at a time. `git(args)` returns the command's stdout.
 */
export function jobChanges({ git, head, into }) {
  const from = git(['merge-base', head, into]).trim();
  return parseRawDiff(git(['diff', '--raw', '-z', '--no-renames', '--ignore-submodules=none', from, head])).map(
    ({ path, dstMode }) => {
      const deleted = dstMode === '000000';
      const lines =
        isTestPath(path) && !deleted
          ? patchLines(git(['diff', '-U0', '--no-renames', from, head, '--', path]))
          : { added: [], removed: [] };
      return { path, deleted, ...lines };
    },
  );
}
