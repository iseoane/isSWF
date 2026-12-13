# Job brief

## Identity and authorization

- Job ID and brief revision: I0099 J003, r1
- Source issue or request: I0098 retrospective P3 (operator 2026-12-13, "Ok").
- Trusted authorization reference: operator initiative start `/isswf:isswf-coordinator I0099` (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0099-j003` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS, dispatch.md "Write a change yourself"); no worker launch. Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0099-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing (agent instructions).

## Objective

- Observable outcome: the coordinator's "Write a change yourself" procedure says to record the coordinator-inline route in the brief's `Operation ownership` line before the first edit, in that one canonical place.
- Why this work is needed: retrospective F4: a brief named the Pi worker while the coordinator implemented inline, and the reviewer failed the job on process.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `.agents/skills/isswf-coordinator/references/dispatch.md`, section "Write a change yourself", step 2.
- Explicit exclusions: no new paragraph in `SKILL.md`, no template change, no check (the route choice is judgment, per the retrospective).
- Acceptance criteria: plan J003 acceptance.
- Checks and expected evidence: `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: isswf-writing for one agent-facing sentence; no TDD (prose only, no honest RED).
- Methodology considered: isswf-writing selected; TDD not selected: prose only.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: one canonical place, no copy elsewhere. Spec: plan J003 acceptance.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5f7591392522be48b58b9ab8e493d6c821f566df
- Referenced input paths: `.factory/initiatives/I0099/plan.md`, `.factory/retrospectives/2026-12-13-i0098.md`
- Grounding or prior evidence: `.agents/skills/isswf-coordinator/references/dispatch.md:9-17` ("Write a change yourself"); brief template field `Operation ownership` in `.factory/templates/job-brief.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0099-j003`, branch `i0099-j003`.
- Coordinator owns the plan, this brief and the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5); no child launch for implementation.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0099-j003`.
- Finite cumulative actor/correction-call and cost limits: one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
