# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J006, r1
- Source issue or request: I0093 retrospective proposal, added to the I0094 plan (operator 2026-12-08).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j006` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: the coordinator's review dispatch asks the reviewer for the review template's field shape with bare identity values and a bare aggregate verdict; the coordinator writes V records with `isswf-record-new review-from`; and `review-from` refuses a report that adds notes to `Base commit SHA:`, `Candidate commit SHA, or reproducible snapshot identity:` or the aggregate verdict, naming the field.
- Why this work is needed: I0093 reviews returned annotated identity and verdict lines that the round-chaining check then misread (I0093 retrospective).
- Size: S.

## Scope and acceptance

- Included paths or behavior: `.agents/skills/isswf-coordinator/references/review-dispatch.md` (dispatch request wording; line 18 already names `review-from`, keep or tighten it), `tools/isswf-record-new-core.mjs` (`reviewRecordText`, lines 198-211; `recordBase` 80-85 already refuses a non-bare base with `base-not-recorded`), its tests (`tests/isswf-record-new-review.mjs` or the existing review-from test), `docs/en/operations.md` "Record creation" and `docs/es/operations.md`.
- Explicit exclusions: no change to `tools/isswf-record-check-core.mjs` round chaining; J009 (symlinked report, label/timestamp normalization, resolution-form messages) is a separate job that follows this one.
- Acceptance criteria: plan J006 acceptance. A candidate line holding a full SHA plus any other text, and an aggregate verdict line holding anything other than one of `pass`, `fail`, `inconclusive` (case-insensitive, optional surrounding backticks), are refused with a code that names the field (follow the existing `template-field-missing` `{ field }` detail shape); a reproducible snapshot identity that is not a SHA stays accepted for the candidate; bare values pass unchanged. If the existing base refusal lacks the field name, add it.
- Checks and expected evidence: the changed record-new tests; `node tests/isswf-record-check.mjs .`; `node tools/check-test-budgets.mjs`; `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each. New tests cover: annotated candidate refused, annotated verdict refused, snapshot identity accepted, bare values accepted.
- Selected methods and required evidence: none.
- Methodology considered: isswf-writing selected (reference and guide text); isswf-tdd not selected: the refusal tests are written with the change; design principles not selected: refusal codes follow the existing shape.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: refusals named and tested, no false refusal of a snapshot identity, docs en/es match. Spec: plan J006 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 23bed17b31dbd6bc2046e09e711f26c33248422f
- Referenced input paths: `.factory/initiatives/I0094/plan.md`, `.factory/templates/review.md` (lines 12-13, 41).
- Grounding or prior evidence: `tools/isswf-record-new-core.mjs:88-92` `reviewCandidate` treats a non-bare candidate as a snapshot identity (no refusal); `tools/isswf-record-check-core.mjs:179-199` reads the aggregate verdict for round chaining.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j006`, branch `i0094-j006`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j006`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
