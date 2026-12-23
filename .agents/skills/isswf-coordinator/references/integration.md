# Integrate work

Read this reference from the [coordinator skill](../SKILL.md) before a push, a pull request, a CI wait, a merge or a job integration, and before the first job branch of an initiative-branch initiative. The rules that apply in every stage stay in the skill.

## CI wait

Follow the shared [feature-delivery CI wait and exact-head contract](../../../roles/references/feature-delivery.md#drive-the-work-through-delivery).

## Parallel jobs: stamps and batch pull requests

The integration gate expects a job-tier stamp (written by `isswf-verify --tier job`) on each branch head before integration, and a batch branch head (a merge commit) needs its own job-tier run before its push or PR. For a plan that selects the per-job PR flow (`Integration: per-job-pr`), after the stamps open one PR per job, or one batched PR: merge the reviewed branches into a batch branch with merge commits, fix a CI failure forward on a new branch added to the batch, and never rewrite a reviewed branch. Run `coverage` on the batch, and remove each worktree after the merge (a finished child's shell can hold the directory on Windows, so check that it is gone). See `docs/en/dispatch.md`, "Parallel work".

### Initiative-branch integration (default)

New initiatives use this flow unless their plan states `Integration: per-job-pr`. Before the first job, publish the branch `initiative/<ID>` from the base. Before cutting a job branch, sync the base into the initiative branch.

Before calling `isswf-integrate integrate` for a job, commit and push its brief, attempt and review records to `<remote>/<base>`; the job branch carries only code.

For each reviewed job, stamp its head with `isswf-verify --tier job` and run `isswf-integrate integrate` without `--pr`: it reads the job's records from the base, checks review coverage for that job, merges it into the initiative branch with a merge commit and closes it on the base. The close commit carries the plan only, because the job's records are already on the base.

The last job merges and then refuses with `initiative-close-required`; leave it open. Stamp the initiative branch head with `isswf-verify --tier initiative`, open one pull request from `initiative/<ID>` to the base and merge it with `isswf-integrate initiative` on green CI at its exact head. Only then close the last job by hand, with its records already on the base and the initiative close verification at the base's head.

Record a CI failure on that pull request as a `ci-only` block in `<initiative>/ci-misses.md` on the initiative branch, fix it forward on a new job, and do not edit a closed job's records on the base afterwards, which can make the pull request conflict. See `docs/en/integration.md`, "Initiative-branch integration (default)".

### One pull request per initiative

An initiative-branch initiative opens one pull request, from `initiative/<ID>`. While an initiative is open, a `gh pr create` from any other head needs a body line `Outside initiative: <reason>`; use it only for work that really is outside the initiative, and put the line in the text itself, not behind a command substitution, a variable, a backslash path or standard input. Whether the gate refuses, notes or ignores a pull request without it depends on the project's mode; `docs/en/integration.md`, "Integration gate", defines the modes and the rule.

## Job integration

`isswf-integrate integrate` (the command the coordinator skill points to for integrating a reviewed job) refuses with a named `code` and changes nothing when the job branch has no commit of its own (`no-own-commits`), a merged job lacks its records (`merged-without-records`), the last review failed (`review-failed`), or the brief, attempt, review, review coverage, exact-head CI, base branch, worktree or records-only push grant is not as required, or when closing the job would complete the initiative (close that last job by hand, with the initiative close verification; the steps are in [closing](closing.md)); otherwise it merges with the head pinned, records the close in the plan, pushes that records-only commit and removes the job worktree and branch. `node <factory-root>/tools/isswf-integrate.mjs state ...` (same flags without `--evidence`; `--pr` is optional) prints the derived lifecycle state without writing. The sequence is in `docs/en/integration.md` under "Job integration".
