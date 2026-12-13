# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J014, r1
- Source issue or request: operator 2026-12-13: a coordinator override the operator authorized must also excuse a code commit in the coverage check.
- Trusted authorization reference: operator conversation 2026-12-13, "Adelante con tu propuesta", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j014` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; `isswf-tdd`; `isswf-security` (the override weakens an integration guard, so its trigger must stay narrow).
- Coordinator-assigned ID; do not reuse it: I0094-J014-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `isswf-handoff coverage` (and every caller of `uncoveredCommits`, including the integration gate) excuses a commit that changes code when a `- Coordinator override` line of a review in the chain names it by SHA (at least seven characters) and carries operator authority: the text `Authority: operator <YYYY-MM-DD>` followed by the operator's decision quoted in double quotes (ASCII or typographic). Such commits are listed under `overridden` with `authority: "operator"`. An override line without that authority still excuses documentation only, as today.
- Why this work is needed: on 2026-12-13 the operator approved integrating an unreviewed one-line comment fix in a workflow (I0094 J010 V004), but the coverage check in CI refused it because an override never excuses code, so a fifth review round was needed for a decision the operator had already made.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-handoff-core.mjs` (`uncoveredCommits`, `overrideCommitsOf` or a sibling helper), `tools/isswf-handoff-coverage-core.mjs` if the output shape needs it, `tests/isswf-handoff.mjs` or the existing coverage test, `docs/en/operations.md` and `docs/es/operations.md` (`coverage` paragraph), and `.agents/roles/references/` or `docs/durable-work.md` only where they state that an override never excuses code.
- Explicit exclusions: no change to how review chains or ranges are computed; an override line still names commits by SHA; no other record format change.
- Acceptance criteria: plan J014 acceptance.
- Checks and expected evidence: the focused coverage test(s) red then green; `node tests/isswf-handoff.mjs .`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a failing test for an operator-authorized code override and for an override without authority that still refuses code, then the fix.
- Methodology considered: design principles not selected: one predicate change in an existing helper.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the authority trigger is exact and cannot match a line without an operator date and quoted decision; docs en/es match. Spec: plan J014 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 770cd101cf79d6436c74eb416543305783a35049
- Referenced input paths: `.factory/initiatives/I0094/plan.md`, `.factory/initiatives/I0094/jobs/J010/V004.md`
- Grounding or prior evidence: `tools/isswf-handoff-core.mjs` `uncoveredCommits` excuses a named commit only when every path passes `isDocsPath`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j014`, branch `i0094-j014`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection through `tools/isswf-pi-launch.mjs`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j014`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
