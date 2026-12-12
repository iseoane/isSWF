# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J013, r1
- Source issue or request: operator 2026-12-12, the Bun release test must clean its temporary directory.
- Trusted authorization reference: operator conversation 2026-12-12, "Si al test de bun que limpie", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; coordinator (XS): edits and commits on branch `i0094-j013`, push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator implements (size XS) and owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J013-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

- Observable outcome: `tests/bun-release.mjs` removes its `isswf-bun-release-*` directory when it fails or is interrupted (SIGINT, SIGTERM), not only when it passes; `ISSWF_KEEP_BUN_RELEASE=1` still keeps it.
- Why this work is needed: failed or killed runs left about 850 MB each in the temporary directory and filled /tmp (2026-12-12), which made Pi workers fail with EDQUOT.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `tests/bun-release.mjs` only.
- Explicit exclusions: no change to what the test checks.
- Acceptance criteria: plan J013 acceptance.
- Checks and expected evidence: `node tests/bun-release.mjs .`; `node tools/check-test-budgets.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: cleanup on a path that needs a killed process.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: cleanup cannot remove anything but the test's own directory. Spec: plan J013 acceptance.
- Constraints: `isswf:isswf-reviewer` on its current selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d2af9c91625d034c07e3eb2f91126517f3d9819f
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tests/bun-release.mjs` removes the directory in `finally` only when `passed`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j013`, branch `i0094-j013`.
- Coordinator owns the plan, this brief and the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator (XS rule).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j013`.
- Finite cumulative actor/correction-call and cost limits: three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
