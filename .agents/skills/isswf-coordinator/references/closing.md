# Closing an initiative

Read this reference from the [coordinator skill](../SKILL.md) before closing an initiative, that is, before the last job's close commit. The contracts stay in their canonical sources: [integration](integration.md) for the flows and `docs/en/guards.md`, "Plan commit guard", for the plan commit guard and its close gate; this page only orders the steps.

The last job is the one whose close would complete every job. `isswf-integrate integrate` refuses it with `initiative-close-required` and changes nothing else, so the coordinator closes it by hand. A job refused as `no-own-commits` or `merged-without-records` after a merge made outside the command names in `next` the steps to close it by hand.

## Steps

1. **Merge the code.**
   - Initiative-branch flow (default): after the last job's `isswf-integrate integrate` merged it into `initiative/<ID>` and refused, leave the job open. Stamp the initiative branch head with `isswf-verify --tier initiative`, open one pull request from `initiative/<ID>` to the base, whose body starts with [What to look at yourself](../../isswf-pr/references/pr-description.md#what-to-look-at-yourself), send the operator those lines without waiting, and merge it with `isswf-integrate initiative` on green CI at its exact head.
   - Per-job-pr flow (`Integration: per-job-pr`): merge the last job's pull request by hand on green CI at its exact head (`gh pr merge <n> --merge --match-head-commit <head>`), because `isswf-integrate integrate` refuses before merging.

2. **Record the close verification** on the base at its head, with the working tree clean outside `<state directory>/initiatives/`. Run `node <factory-root>/tools/isswf-verify.mjs --project <absolute project path> --tier initiative --record <ID>`, or, when the checks run as a CI workflow or are limited to other platforms, write a `source: "ci"` record by hand with its `runUrl` and the run's head SHA after the run passes. Every check must be `passed`; the guard refuses a `not run` one. The record is `<state directory>/initiatives/<ID>/close-verification.json`.
3. **Decide the open proposals.** Bring each `## Proposals` item of the plan without a recorded decision to the operator, in one message, and mark each item with the decision and the operator's words in a form the plan commit guard accepts (`docs/en/guards.md`, "Plan commit guard"): accepted into a job or initiative, accepted as a future action, or discarded; `Resolved:` marks an item that other work already did. `node <factory-root>/tools/isswf-status.mjs --project <absolute project path>` lists the open items of every initiative. The guard refuses the close commit while one is open.

   **Look at the models.** When the selection file has `"mode": "automatic"`, first run `node <factory-root>/tools/isswf-misses.mjs models --project <absolute project path>` (`docs/en/review.md`, "Look at the models"). When `ok` is false, report its `message` to the operator. When `due` is true:
   - Bring each group whose `advice` is not `keep` to the operator, in the same message as the open proposals, with its row, models, counts and cost. `stronger-worker` proposes a stronger worker for the row, `cheaper-trial` a trial of a cheaper one, and `not-enough-data` only says that the group is too small to judge.
   - Change nothing in the selection file without the operator's answer.
   - Never propose another reviewer from these counts: a reviewer that finds less makes the share of passed reviews go up. For a change of reviewer, propose an exam with known defects.
   - Add the `line` of the output to the plan's `## Decisions`. The command reads it to count only later jobs.

4. **Edit the plan.** Set the last job `completed`, `Next step: None.`, `Blocker: None.`, and fill its `### Evidence` (the review, the merged pull request and the green CI run). Keep other jobs' state as it is.
5. **Commit once.** Stage only the plan and `close-verification.json` and commit them alone (a pathspec, `-a` or a `git add` in the same command counts tracked changes outside `<state directory>/initiatives/`, and the guard refuses them). The plan commit guard allows the commit only when the record is valid and its `head` is at or after the newest commit outside `<state directory>/initiatives/`.
6. **Push the records-only commit** to the base under the records-only grant, then remove the job's worktree and branch only under the operator's explicit authorization (see [durable work](../../../../docs/durable-work.md)). Then run `node <factory-root>/tools/isswf-temp-clean.mjs`, which removes the old temporary folders that killed runs of isSWF left (`docs/en/verification.md`, "Leftover temporary folders"). A folder that it keeps or cannot remove does not stop the close: name each entry of `failed` in the close report, and do not remove it another way.

7. **Write the close report.**
   - Include the lines that [What to look at yourself](../../isswf-pr/references/pr-description.md#what-to-look-at-yourself) defines, updated with anything found after the pull request opened.

   - End with one line proposing a short retrospective (`isswf-retrospective`) of that initiative; it runs only after the operator accepts, analyzed by an `isswf-researcher` as the [retrospective procedure](../../../roles/references/retrospective.md#who-analyzes) says.
   - Record the answer as one line in the initiative's plan `## Decisions`: when the operator declines, `Operator <date>: retrospective skipped at close.`; when the operator accepts, `Operator <date>: retrospective accepted.` with the record path once written; when the operator does not answer before the next work starts, `Coordinator <date>: retrospective skipped at close (no answer).` Any text, such as the operator's words, goes after the form's closing period; the plan commit guard refuses a near-miss line (`... skipped at close ("1 no").`).
   - That line is a records-only commit too.
   - Until the line is recorded, `isswf-status` reports the initiative in `retrospectivePending`, the panes show it, and the plan commit guard refuses the commit that starts another initiative's first job. The project's optional `<state>/retrospective.json` (`{ "schemaVersion": 1, "from": <n> }`) sets the first initiative number the rule applies to; without it every closed initiative counts.

A fault at any step is a recovery case, not a reason to bypass the guard: read [recovery](recovery.md).
