# Job brief

## Identity and authorization

- Job ID and brief revision: I0097 J004, r1
- Source issue or request: I0096 retrospective P4 (operator 2026-12-13, "Ok a las propuestas").
- Trusted authorization reference: operator conversation 2026-12-13, "Ok a las propuestas", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0097-j004` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS) implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; none selected: one reference sentence.
- Coordinator-assigned ID; do not reuse it: I0097-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: The coordinator review reference tells the coordinator to run `isswf-verify --tier job` on the candidate before preparing the last review round it expects, so budget, lint and similar fixes land inside the reviewed range.
- Why this work is needed: in I0096 J001 the spawn budget failure surfaced only after the last review, which added an unreviewed commit and an extra round.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: one sentence in the coordinator reference that orders review preparation (`.agents/skills/isswf-coordinator/references/`).
- Explicit exclusions: no tool change.
- Acceptance criteria: plan J004 acceptance.
- Checks and expected evidence: `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock time of each. Run `node tools/isswf-verify.mjs --project <absolute worktree> --tier job` on the candidate before returning.
- Selected methods and required evidence: none selected: one reference sentence.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the sentence lives in the canonical reference, not duplicated. Spec: plan J004 acceptance.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 94b03828fd6d9656e7b80d50c5f79fdc5ca3b454
- Referenced input paths: `.factory/initiatives/I0097/plan.md`, `.factory/retrospectives/2026-12-13-i0096.md`
- Grounding or prior evidence: I0096 J001 commit 72f97108 after V003.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0097-j004`, branch `i0097-j004`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator inline (XS).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0097-j004`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
