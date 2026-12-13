# Job brief

## Identity and authorization

- Job ID and brief revision: I0101 J002, r1
- Source issue or request: I0100 retrospective P2 (operator 2026-12-13, "Los 4", then "Adelante").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0101-j002` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` (S) on its `pi` selection through `tools/isswf-pi-launch.mjs` (background, 30-minute default). Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0101-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf-pi-launch` refuses, before Pi starts, a task whose text contains an isSWF tool refusal (`{"ok":false,"code":`), with code `invalid-task` or a new specific code and the 1-based line number; any other task launches as before.
- Why this work is needed: retrospective F1: an unquoted heredoc ran a backticked command and its refusal JSON replaced the instruction text in two worker tasks.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-pi-launch.mjs`, `tests/isswf-pi-launch.mjs`, test budget if needed, the launcher refusal list in `docs/en/operations.md` and `docs/es/operations.md` (and `docs/en/reference.md`/`docs/es/reference.md` if refusals are listed there).
- Explicit exclusions: dispatch guard conditions unchanged; no other task-text heuristics.
- Acceptance criteria: plan J002 acceptance. Variants: refusal line alone, refusal embedded mid-line, task quoting the pattern inside a code span is still refused (state this as a known limit), task without it.
- Checks and expected evidence: `node tests/isswf-pi-launch.mjs .`, `node tooling/quality/test-budgets.mjs` (pi-launch budget 190 is at the ceiling: raise it with the measured count), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the new tests failing, then GREEN.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Spec: plan J002 acceptance and the variants above; Standards: project code and writing standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ff1a91f78b9f566379df78c9840126efd70fdb26
- Referenced input paths: `.factory/initiatives/I0101/plan.md`, `.factory/retrospectives/2026-12-13-i0100.md`
- Grounding or prior evidence: task read at `tools/isswf-pi-launch.mjs:256`; `launch` at :165 refuses with `fail(code, message)` before starting Pi.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0101-j002`, branch `i0101-j002`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection in `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0101-j002`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
