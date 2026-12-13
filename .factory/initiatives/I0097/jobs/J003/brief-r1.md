# Job brief

## Identity and authorization

- Job ID and brief revision: I0097 J003, r1
- Source issue or request: I0096 retrospective P3 (operator 2026-12-13, "Ok a las propuestas").
- Trusted authorization reference: operator conversation 2026-12-13, "Ok a las propuestas", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0097-j003` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS) implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; none selected: a one-line normalization with a focused test.
- Coordinator-assigned ID; do not reuse it: I0097-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `isswf-verify --project .` (any relative path) resolves against the working directory and behaves as the absolute path does.
- Why this work is needed: an attempt record in I0096 J002 recorded a stale check with `--project .`, which the verifier refuses, and the review came back inconclusive.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-verify.mjs` argument parsing, its test, and docs in both languages that state the absolute-path requirement.
- Explicit exclusions: no change to other tools.
- Acceptance criteria: plan J003 acceptance.
- Checks and expected evidence: `node tests/isswf-verify.mjs .` (or the verify test that covers argument parsing), `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock time of each. Run `node tools/isswf-verify.mjs --project <absolute worktree> --tier job` on the candidate before returning.
- Selected methods and required evidence: none selected: a one-line normalization with a focused test.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: resolve once at parse time. Spec: plan J003 acceptance; variants: `.`, `./sub/..`, an absolute path, an empty string still refused.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 94b03828fd6d9656e7b80d50c5f79fdc5ca3b454
- Referenced input paths: `.factory/initiatives/I0097/plan.md`, `.factory/retrospectives/2026-12-13-i0096.md`
- Grounding or prior evidence: `tools/isswf-verify.mjs:42` refuses a non-absolute `--project`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0097-j003`, branch `i0097-j003`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator inline (XS).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0097-j003`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
