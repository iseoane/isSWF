# Job brief

## Identity and authorization

- Job ID and brief revision: I0100 J003, r1
- Source issue or request: I0099 retrospective P3 (operator 2026-12-13, "ok crea 1 iniciativa para todo y adelante!").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0100-j003` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS, dispatch.md "Write a change yourself"); no worker launch. Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0100-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.

## Objective

- Observable outcome: the coordinator's dispatch reference or the worker profile says, once, that a change adding a check or parser over existing records, documents or configuration runs it over every existing file of that kind and reports the result in its attempt record before the first review.
- Why this work is needed: retrospective F1: I0099 J002 needed three review rounds; a scan of the 1216 existing records, done only in round 3, would have shown the missed formats in round 1.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `.agents/roles/worker.md` or `.agents/roles/references/` (where checks are described), one sentence; `tooling/quality/stale-statements.json` only if a sentence is replaced.
- Explicit exclusions: no tool or test; no change to review rules.
- Acceptance criteria: plan J003 acceptance. The sentence names the attempt record as where the result goes and does not repeat an existing rule.
- Checks and expected evidence:  `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: No TDD: prose only.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/skills/isswf-writing/SKILL.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: placed in the canonical source, not duplicated. Spec: plan J003 acceptance. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3379d4c4b0d035b1f728b1df0be130a8b8d86cc4
- Referenced input paths: `.factory/initiatives/I0100/plan.md`, `.factory/retrospectives/2026-12-13-i0099.md`
- Grounding or prior evidence: worker profile `.agents/roles/worker.md`; verification guidance under `.agents/roles/references/`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0100-j003`, branch `i0100-j003`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5); no child launch for implementation.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0100-j003`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
