# Job brief

## Identity and authorization

- Job ID and brief revision: I0096 J002, r1
- Source issue or request: I0094 J008 V001 F2 (operator 2026-12-13).
- Trusted authorization reference: operator conversation 2026-12-13, "Ok", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0096-j002` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS) implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; none selected: data-only entries.
- Coordinator-assigned ID; do not reuse it: I0096-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `.factory/verification.json` has one entry for each of `tests/isswf-handoff-coverage.mjs`, `tests/isswf-handoff-coverage-merges.mjs`, `tests/isswf-handoff-coverage-ranges.mjs` and `tests/isswf-handoff-coverage-resolutions.mjs`, each covering the test, its support files and the handoff tools it exercises, so `isswf-verify --tier job` runs them when those tools change.
- Why this work is needed: in I0094 J014 the coverage test file that held every new assertion was not run by job-tier verify, because no manifest entry selects it.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `.factory/verification.json` only.
- Explicit exclusions: no test or tool change.
- Acceptance criteria: plan J002 acceptance.
- Checks and expected evidence: `node tools/isswf-verify.mjs --project <worktree> --stale`; the manifest test; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none selected: data-only entries.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: each entry's `covers` lists the files the test actually imports or spawns; platforms and cost match the sibling `isswf-handoff` entry. Spec: plan J002 acceptance.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ed37c0224b03c85201334a975b390cdf4d88d3cc
- Referenced input paths: `.factory/initiatives/I0096/plan.md`, `.factory/retrospectives/2026-12-13-i0094.md`
- Grounding or prior evidence: the sibling `isswf-handoff` entry in `.factory/verification.json` covers only `tests/isswf-handoff.mjs`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0096-j002`, branch `i0096-j002`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator inline (XS).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0096-j002`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
