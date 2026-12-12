# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J009, r1
- Source issue or request: I0095 retrospective P3, added to the I0094 plan (operator 2026-12-12).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j009` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J009-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: `isswf-record-new review-from` turns three report forms that today are refused into a valid record: a report path that is a symlink to a regular file, a limits line with an older or shortened label (for example `- Reviewer limits:` instead of the full template label), and a Review timestamp that is a date or a non-ISO time (replaced with the run time, as an empty one is today); and a finding resolution in the wrong form is refused with a message that quotes the accepted form with one example.
- Why this work is needed: in I0094 the coordinator rewrote reports by hand to get past these three refusals (I0095 retrospective P3).
- Size: M.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-record-new.mjs` `writeReviewFromReport` (line 229 uses `lstat`, which refuses a symlink: follow it with `stat`, still requiring a regular file under the size cap); `tools/isswf-record-new-core.mjs` `reviewRecordText` (label normalization for the limits line only, mapped to the template label; timestamp normalization when the value is not an ISO instant); `tools/isswf-record-check-core.mjs` `resolutionViolations` message (line 141 already names the form; add a concrete example such as `F1 fixed: reason`). Tests in `tests/isswf-record-new-review.mjs` and the record-check test; docs `docs/en/operations.md` and `docs/es/operations.md` where review-from is described.
- Explicit exclusions: J006 refusals stay as merged (annotated Base, Candidate, verdict); no general fuzzy label matching beyond the limits line.
- Acceptance criteria: plan J009 acceptance: each of the three inputs produces a valid record instead of a refusal; a resolution in the wrong form is refused with a message quoting `<ID> <state>: reason`; tests on Linux and Windows CI; docs en/es.
- Checks and expected evidence: `node tests/isswf-record-new-review.mjs .`; `node tests/isswf-record-new-complete.mjs .`; `node tests/isswf-record-check.mjs .`; `node tools/check-test-budgets.mjs`; `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each. On Windows a symlink may need privileges: skip that one case there with a stated reason if creation fails.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: per-case assertions in the existing tests; design principles: normalize only the three named forms.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: symlink target still a regular file under the cap, normalization limited to the named forms, J006 refusals unchanged. Spec: plan J009 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c4c7f5e8e367ea255f9e8bc92ec1c3b1a82e78b3
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-record-new.mjs:229-230` refuses a non-regular `lstat` result with `report-not-found`; `tools/isswf-record-new-core.mjs` `REVIEW_TIMESTAMP` and `reviewRecordText` fill an empty or placeholder timestamp; `tools/isswf-record-check-core.mjs:141` builds the resolution message.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J006 (merged).
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j009`, branch `i0094-j009`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j009`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
