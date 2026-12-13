# Job brief

## Identity and authorization

- Job ID and brief revision: I0098 J004, r1
- Source issue or request: I0097 retrospective P4 (operator 2026-12-13, "ok").
- Trusted authorization reference: operator conversation 2026-12-13, "ok" to the I0097 retrospective proposals, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0098-j004` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; Debugging (isswf-debug) to establish the cause, then TDD (isswf-tdd) for the fix.
- Coordinator-assigned ID; do not reuse it: I0098-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: The integration gate finds the stamp `isswf-verify --tier job` wrote for a verified candidate in a linked worktree, or the cause is documented when it is intended behavior.
- Why this work is needed: in I0097 the gate (observe) reported no stamp for 056ac027 and 553606ee although job-tier verify passed on a clean tree at both; enforce mode would refuse the push.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-integration-gate-core.mjs` stamp lookup, the stamp writer in `tools/isswf-verify.mjs`, their tests, and docs in both languages if behavior changes.
- Explicit exclusions: no change to which checks a stamp requires.
- Acceptance criteria: plan J004 acceptance.
- Checks and expected evidence: the integration-gate and verify tests, `node tooling/quality/test-budgets.mjs` if spawn counts change, `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock time of each. Run `node tools/isswf-verify.mjs --project <absolute worktree> --tier job` on the candidate before returning.
- Selected methods and required evidence: Debugging (isswf-debug) to establish the cause, then TDD (isswf-tdd) for the fix.
- Methodology considered: design principles not selected: a narrow change in one existing path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: one stamp location rule shared by writer and reader. Spec: plan J004 acceptance; variants: main checkout, linked worktree, records-only commit above the stamped one. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 111e18290456f4379d4e38b5bc435417f83c8c30
- Referenced input paths: `.factory/initiatives/I0098/plan.md`, `.factory/retrospectives/2026-12-13-i0097.md`
- Grounding or prior evidence: reader at `tools/isswf-integration-gate-core.mjs:120` (`${base}/isswf/verification-stamps/<sha>.json`); hypothesis to test, not a conclusion: writer and reader resolve different git directories in a linked worktree.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0098-j004`, branch `i0098-j004`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: pi worker selection from `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0098-j004`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
