# Job brief

## Identity and authorization

- Job ID and brief revision: I0100 J002, r1
- Source issue or request: I0099 retrospective P2 (operator 2026-12-13, "ok crea 1 iniciativa para todo y adelante!").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0100-j002` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` (S) on its `pi` selection through `tools/isswf-pi-launch.mjs` (background, 30-minute default). Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0100-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `detectMisses` does not propose a `ci-only` miss for a failed CI run whose start (`createdAt`) is earlier than the commit time of the commit that added the passing review of that candidate; a failed run after that commit still is a miss.
- Why this work is needed: retrospective F8: the coverage gate failed CI on a merge pushed before its review existed, and `isswf-misses detect` reported it as an escaped defect.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-misses-core.mjs` (`passingReviews` records when each review entered Git; the `ci-only` loop compares it with `run.createdAt`), `tests/isswf-misses.mjs`, the `isswf-misses` paragraph of `docs/en/operations.md` and `docs/es/operations.md`.
- Explicit exclusions: `revert` and `uncovered-commit` kinds unchanged; runs without a parseable `createdAt` keep today's behavior (reported).
- Acceptance criteria: plan J002 acceptance. Variants: run before the review commit (skipped), run after (reported), run at a record-only head after the candidate, a review re-added or edited later (use the commit that first added the passing verdict, or state the chosen rule), missing `createdAt`.
- Checks and expected evidence: `node tests/isswf-misses.mjs .`, `node tests/isswf-acceptance.mjs .` if present, test budgets (`node tooling/quality/test-budgets.mjs`), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the new tests failing, then GREEN.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: reuses the existing git runner; no extra spawn per run beyond one log query per review. Spec: plan J002 acceptance and the variants above. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3379d4c4b0d035b1f728b1df0be130a8b8d86cc4
- Referenced input paths: `.factory/initiatives/I0100/plan.md`, `.factory/retrospectives/2026-12-13-i0099.md`
- Grounding or prior evidence: `ci-only` loop at `tools/isswf-misses-core.mjs:150-156`; `passingReviews` at :16 reads reviews at HEAD with `git show`; runs come from `gh run list` JSON with `createdAt` (`tests/isswf-misses.mjs:47`). Real case: CI run 49128265138 (created 2026-12-13T15:31Z) at 9c199e06, whose review I0099/J003/V002 was committed later.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0100-j002`, branch `i0100-j002`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection in `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0100-j002`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
