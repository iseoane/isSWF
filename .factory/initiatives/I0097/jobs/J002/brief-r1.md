# Job brief

## Identity and authorization

- Job ID and brief revision: I0097 J002, r1
- Source issue or request: I0096 retrospective P2 (operator 2026-12-13, "Ok a las propuestas").
- Trusted authorization reference: operator conversation 2026-12-13, "Ok a las propuestas", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0097-j002` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; TDD (isswf-tdd): red tests for both behaviors, then green.
- Coordinator-assigned ID; do not reuse it: I0097-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: A review record whose verdict lines still hold the template text is refused by the record check at commit, naming the field; and `isswf-record-new review-from` fills a prepared skeleton whose only edit is the `Finding resolutions` line, keeping that line instead of refusing with `record-exists`.
- Why this work is needed: in I0096 the coordinator committed three review records with empty verdicts after editing the prepared skeleton; review-from then refused them and no guard flagged the empty verdicts.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-record-check-core.mjs` (or the commit guard that runs it), `tools/isswf-record-new-core.mjs` `isUnfilledReview` and `writeReviewFromReport`, their tests, and docs in both languages that describe review-from or the record check.
- Explicit exclusions: no change to the review template fields.
- Acceptance criteria: plan J002 acceptance.
- Checks and expected evidence: `node tests/isswf-record-new-review.mjs .`, `node tests/isswf-record-check.mjs .` (or the record-check test that exists), `node tooling/quality/test-budgets.mjs` if spawn counts change, `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock time of each. Run `node tools/isswf-verify.mjs --project <absolute worktree> --tier job` on the candidate before returning.
- Selected methods and required evidence: TDD (isswf-tdd): red tests for both behaviors, then green.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: reuse `isUnfilledReview`; one definition of "unfilled". Spec: plan J002 acceptance; try the variants: only the resolution line edited, the resolution line plus another line edited, a verdict line filled with a non-verdict value, CRLF.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 94b03828fd6d9656e7b80d50c5f79fdc5ca3b454
- Referenced input paths: `.factory/initiatives/I0097/plan.md`, `.factory/retrospectives/2026-12-13-i0096.md`
- Grounding or prior evidence: `isUnfilledReview` at `tools/isswf-record-new-core.mjs:243`; `writeReviewFromReport` in `tools/isswf-record-new.mjs` refuses with `record-exists` when the existing record is not unfilled.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0097-j002`, branch `i0097-j002`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: pi worker selection from `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0097-j002`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
