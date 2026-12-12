# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J001, r1
- Source issue or request: I0094 plan J001 (operator 2026-12-08).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; edits, commits, push of branch `i0094-j001`, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator-owned Git/PR/CI. The coordinator writes the change itself: the behavior already exists; one documentation sentence in en/es remains.
- Profile path and applicable skills: `.agents/roles/worker.md` (applied by the coordinator).
- Coordinator-assigned ID; do not reuse it: I0094-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

- Observable outcome: a job diff that changes `tests/` runs `node tools/check-test-budgets.mjs` and `node tests/fixture-repositories.mjs .` in `isswf-verify --tier job`, and the development guide says so for both.
- Why this work is needed: I0093 found both defects only in CI.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `docs/en/development.md` and `docs/es/development.md`, one sentence each.
- Explicit exclusions: no tool or manifest change; the behavior exists.
- Acceptance criteria: plan J001 acceptance. Grounding: `.factory/verification.json` already has `test-budgets` (added by I0086 J003, d04e6791) and `fixture-repositories` (I0058 J013, 555aa127), both `cost: job` with `tests/` in `covers`; `tools/isswf-verify.mjs:109` selects a check when a changed path is under its covers, and the generic selection is tested by the existing verify tests on Linux and Windows CI. Coordinator probe at 61903f26 in a temporary worktree: a scratch change to `tests/docs-only.mjs` ran both (passed), one to `README.md` ran neither. `docs/en/development.md:63` already describes the `test-budgets` selection; `:73` names `fixture-repositories` without its job-tier selection.
- Checks and expected evidence: `node tooling/quality/check-docs.mjs`, `git diff --check`.
- Selected methods and required evidence: none.
- Methodology considered: isswf-writing selected (guide sentence en/es).
- Required engineering references and application evidence: none.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes, proportionate (documentation only).
- Criteria: the sentence matches the code; en/es meaning equal; the grounding above holds.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 61903f26bf8c955a7502db00a18f720d889fe12d
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: see Acceptance criteria.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j001`, branch `i0094-j001`.
- Coordinator owns the plan, this brief and the attempt.

## Execution and checkpoints

- Requested model and effort: coordinator writes; reviewer `opus`/`medium`.
- Checkpoint cadence or stopping point: one candidate commit, then review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j001`.
- Finite cumulative actor/correction-call and cost limits: three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
