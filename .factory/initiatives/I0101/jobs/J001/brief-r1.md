# Job brief

## Identity and authorization

- Job ID and brief revision: I0101 J001, r1
- Source issue or request: I0100 retrospective P1 (operator 2026-12-13, "Los 4", then "Adelante").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0101-j001` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` (S) on its `pi` selection through `tools/isswf-pi-launch.mjs` (background, 30-minute default). Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0101-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf-review-prepare prepare` runs the record check (`isswf-record-check-core.mjs`, with the target base) over the job's existing `A*.md` and `V*.md` records before it creates the new review record, and refuses with a code naming the file and the violation when any fails; with no violation it prepares as today.
- Why this work is needed: retrospective F2: record-format violations in coordinator-written records reached the reviewer and failed J002 round 3 on records only.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-review-prepare.mjs` (or the module it calls), `tests/isswf-review-prepare.mjs`, test budget if needed, the review-prepare paragraph of `docs/en/operations.md` and `docs/es/operations.md`; also fill the "Operator decision" column of `.factory/retrospectives/2026-12-13-i0100.md` P1-P4 with "approved 2026-12-13 (I0101)".
- Explicit exclusions: record-check rules unchanged; the new review record itself is not checked (it is created afterwards).
- Acceptance criteria: plan J001 acceptance. Variants: first round (no prior records), a violating attempt record, a violating prior review record, all valid. The refusal leaves no review record or handoff files (same as other prepare refusals).
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .` if present, `node tooling/quality/test-budgets.mjs`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the new tests failing, then GREEN.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Spec: plan J001 acceptance and the variants above; Standards: project code and writing standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ff1a91f78b9f566379df78c9840126efd70fdb26
- Referenced input paths: `.factory/initiatives/I0101/plan.md`, `.factory/retrospectives/2026-12-13-i0100.md`
- Grounding or prior evidence: `prepareReview` at `tools/isswf-review-prepare.mjs:102` runs every refusal before creating the record (:99); record-check entry `tools/isswf-record-check.mjs` and `tools/isswf-record-check-core.mjs` with `--base`; test budget `tests/isswf-review-prepare.mjs` 938.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0101-j001`, branch `i0101-j001`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection in `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0101-j001`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
