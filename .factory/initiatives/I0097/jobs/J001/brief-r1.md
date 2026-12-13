# Job brief

## Identity and authorization

- Job ID and brief revision: I0097 J001, r1
- Source issue or request: I0096 retrospective P1 (operator 2026-12-13, "Ok a las propuestas").
- Trusted authorization reference: operator conversation 2026-12-13, "Ok a las propuestas", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0097-j001` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; TDD (isswf-tdd): a red test with the I0096 J002 record shape, then green.
- Coordinator-assigned ID; do not reuse it: I0097-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `tools/isswf-handoff-coverage-core.mjs` chains a review whose base and candidate equal those of the review before it to that earlier review's predecessor, so a same-range re-review (I0096 J002 V002 then V003, both 93e9220a..d9339f5f) keeps the commits before its base covered. A review that genuinely does not chain still ends the chain.
- Why this work is needed: in I0096 J002 the coverage gate reported 93e9220a as unreviewed after a same-candidate re-review, which cost an operator decision and an extra full-range review round.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-handoff-coverage-core.mjs`, the coverage tests under `tests/isswf-handoff-coverage*.mjs`, and docs that describe the chain rule (both languages) if any.
- Explicit exclusions: no change to override handling or to review records.
- Acceptance criteria: plan J001 acceptance.
- Checks and expected evidence: `node tests/isswf-handoff-coverage.mjs .` and the sibling coverage tests; `node tooling/quality/test-budgets.mjs` if spawn counts change; `git diff --check`. Record wall-clock time of each. Run `node tools/isswf-verify.mjs --project <absolute worktree> --tier job` on the candidate before returning.
- Selected methods and required evidence: TDD (isswf-tdd): a red test with the I0096 J002 record shape, then green.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the chain rule stays one predicate; no weakening of the "first review that does not chain ends it" property. Spec: plan J001 acceptance; try the variants: same range twice, three times, same candidate with a different base, a same-range review between non-chaining reviews.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 94b03828fd6d9656e7b80d50c5f79fdc5ca3b454
- Referenced input paths: `.factory/initiatives/I0097/plan.md`, `.factory/retrospectives/2026-12-13-i0096.md`
- Grounding or prior evidence: `chainsTo` at `tools/isswf-handoff-coverage-core.mjs:77` requires the earlier candidate to equal or precede the later base; the chain loop is at line 142.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0097-j001`, branch `i0097-j001`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: pi worker selection from `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0097-j001`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
