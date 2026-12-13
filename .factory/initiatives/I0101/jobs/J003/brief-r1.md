# Job brief

## Identity and authorization

- Job ID and brief revision: I0101 J003, r1
- Source issue or request: I0100 retrospective P3 (operator 2026-12-13, "Los 4", then "Adelante").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0101-j003` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS, dispatch.md "Write a change yourself"); no worker launch. Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0101-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.

## Objective

- Observable outcome: the coordinator dispatch reference states once that in this repository the coordinator runs `npm ci --prefix tooling/quality --ignore-scripts` in every new job worktree before dispatch or its own edit, single or parallel.
- Why this work is needed: retrospective F4: both I0100 worker job-tier verifications failed lint and dead-code for lack of `tooling/quality/node_modules`.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `.agents/skills/isswf-coordinator/references/dispatch.md` (move the install sentence out of "Parallel jobs" to where a job worktree is prepared); the EN/ES operations guide sentence at line 345 only if it must change.
- Explicit exclusions: command guard unchanged; no tool change.
- Acceptance criteria: plan J003 acceptance. Exactly one statement of the step remains.
- Checks and expected evidence:  `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: No TDD: prose only.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/skills/isswf-writing/SKILL.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Spec: plan J003 acceptance and the variants above; Standards: project code and writing standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ff1a91f78b9f566379df78c9840126efd70fdb26
- Referenced input paths: `.factory/initiatives/I0101/plan.md`, `.factory/retrospectives/2026-12-13-i0100.md`
- Grounding or prior evidence: existing sentence at `.agents/skills/isswf-coordinator/references/dispatch.md:45`; `docs/en/operations.md:345`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0101-j003`, branch `i0101-j003`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5); no child launch for implementation.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0101-j003`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
