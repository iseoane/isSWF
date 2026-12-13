# Job brief

## Identity and authorization

- Job ID and brief revision: I0096 J001, r1
- Source issue or request: I0094 retrospective P3 (operator 2026-12-13): review-from refused a relative report path and backticked SHA lines.
- Trusted authorization reference: operator conversation 2026-12-13, "Ok", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0096-j001` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker on its `pi` selection through `tools/isswf-pi-launch.mjs` implements; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; `isswf-tdd`: a failing test for a relative report path and for backticked SHA lines, then the fix.
- Coordinator-assigned ID; do not reuse it: I0096-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `node tools/isswf-record-new.mjs review-from` accepts a relative `--report` path, resolved against the current working directory, and accepts the report's `Base commit SHA` and `Candidate commit SHA` values written in backticks, recording them as bare SHAs; every other validation stays as it is.
- Why this work is needed: in I0094 the coordinator lost two rounds to `invalid-report` (relative path) and `base-not-recorded` (backticked SHA) although the report was otherwise valid.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-record-new.mjs` (`invalid-report` check), `tools/isswf-record-new-core.mjs` (the SHA line reader near `base-not-recorded`), the existing record-new test, and `docs/en/operations.md` / `docs/es/operations.md` only if they state that the report path must be absolute.
- Explicit exclusions: no other record field is normalized; a path that does not exist or is not a regular file is still refused; a SHA that is not 40 hex characters is still refused.
- Acceptance criteria: plan J001 acceptance.
- Checks and expected evidence: a failing test for each input, then the fix; the record-new test; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: `isswf-tdd`: a failing test for a relative report path and for backticked SHA lines, then the fix.
- Methodology considered: design principles not selected: a narrow change in one existing input path.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: only backticks around an otherwise valid 40-hex SHA are stripped; path resolution uses the caller's working directory; docs en/es match. Spec: plan J001 acceptance.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ed37c0224b03c85201334a975b390cdf4d88d3cc
- Referenced input paths: `.factory/initiatives/I0096/plan.md`, `.factory/retrospectives/2026-12-13-i0094.md`
- Grounding or prior evidence: `tools/isswf-record-new.mjs:228` refuses a non-absolute report; `tools/isswf-record-new-core.mjs:91` refuses a non-bare SHA.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0096-j001`, branch `i0096-j001`.
- Coordinator owns the plan and this brief. The implementer owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection through `tools/isswf-pi-launch.mjs`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0096-j001`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
