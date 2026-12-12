# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J008, r1
- Source issue or request: I0095 retrospective P2 (`.factory/retrospectives/2026-12-12-i0095.md`), added to the I0094 plan.
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; edits, commits, push of branch `i0094-j008`, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator-owned Git/PR/CI. The coordinator writes the change itself: two mechanical manifest entries, cheaper than briefing a worker.
- Profile path and applicable skills: `.agents/roles/worker.md` (applied by the coordinator).
- Coordinator-assigned ID; do not reuse it: I0094-J008-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

- Observable outcome: job-tier `isswf-verify` runs `tests/isswf-handoff.mjs` and `tests/isswf-review-prepare.mjs` when a diff changes their tools or tests.
- Why this work is needed: I0095 J003 changed both tools and job-tier verify did not run their tests (retro F5).
- Size: S, two manifest entries.

## Scope and acceptance

- Included paths or behavior: `.factory/verification.json` only.
- Explicit exclusions: no tool or test change.
- Acceptance criteria: plan J008 acceptance. Each entry's `covers` is the test plus the import closure of the test and of the tools it runs (`tools/isswf-handoff.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-review-prepare.mjs`), matching how existing entries list covers.
- Checks and expected evidence: `node tests/isswf-handoff.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tools/isswf-verify.mjs --project <checkout> --tier job` with a scratch change to each tool showing the selection, `node tooling/quality/check-docs.mjs`, `git diff --check`.
- Selected methods and required evidence: none.
- Methodology considered: none triggered (no docs, contract or behavior change).
- Required engineering references and application evidence: none.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes, proportionate (manifest data only).
- Criteria: covers lists are complete and correct; JSON shape matches existing entries.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0a857c30d68fbd4b80b4693e0b90a191a3c64e0a
- Referenced input paths: `.factory/initiatives/I0094/plan.md`, `.factory/retrospectives/2026-12-12-i0095.md`
- Grounding or prior evidence: `.factory/verification.json` has no entry naming either test; `tools/check-quality.mjs:151` and `:185` run them in the full check.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j008`, branch `i0094-j008`.
- Coordinator owns the plan, this brief and the attempt.

## Execution and checkpoints

- Requested model and effort: coordinator writes; reviewer `opus`/`medium`.
- Checkpoint cadence or stopping point: one candidate commit, then review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j008`.
- Finite cumulative actor/correction-call and cost limits: three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
