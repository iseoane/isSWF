# Job brief

## Identity and authorization

- Job ID and brief revision: I0106 J003, r1
- Source issue or request: `.factory/initiatives/I0106/plan.md`, Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0106-j003` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0106` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0106-J003-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: `tools/isswf-record-check.mjs` refuses a review record of a job that already has a review when its base is not the latest reviewed candidate, after any verdict, unless the record states a `--since` narrowing that keeps the chain.
- Why this work is needed: J017 V004 used a wrong base, was recorded, and later broke `isswf-integrate` coverage, costing two review dispatches and a record deletion (retrospective F5).
- Objective (plan): A review record whose base breaks the job's review chain is refused
- Size: S (one check rule and its cases).

## Scope and acceptance

- Included: `tools/isswf-record-check-core.mjs` (`roundViolations`), `tests/isswf-record-check*.mjs`, the en/es guide text that describes the round rule if any.
- Explicit exclusions: the coverage algorithm in `tools/isswf-handoff-coverage-core.mjs`; existing records.
- Acceptance criteria:
  1. A round>1 review whose prior review passed must chain (base = prior candidate) or be the review of a correction attempt of that round, as the inconclusive case already requires; a delta that narrows with `--since` still states the prior candidate as base and is accepted.
  2. The J017 V004 record at `a1504d75^` is refused with `review-round-unchained` (or a new stable code) and the J017 V005 record is accepted; use them as fixtures or equivalent synthetic records.
  3. Existing accepted records of recent initiatives (I0104, I0105) still pass the check; any that would now fail is listed in the attempt record and not rewritten.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-record-check-core.mjs:270-288` `roundViolations` (the `chained`, `rerun`, `corrected` conditions).
  - J017 V004 at `git show a1504d75^:.factory/initiatives/I0104/jobs/J017/V004.md`, V005 at HEAD.
- Checks and expected evidence: `node tests/isswf-record-check.mjs .` (or the record-check test that exists); `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: not relevant to this change.
  - isswf-interview: not selected: not relevant to this change.
  - researcher: not selected: not relevant to this change.
  - design principles: not selected: not relevant to this change.
  - execution principles: not selected: not relevant to this change.
  - verification principles: selected: the rule must not refuse existing valid records.
  - isswf-debug: not selected: not relevant to this change.
  - isswf-tdd: selected: pure rule with record fixtures.
  - isswf-e2e: not selected: not relevant to this change.
  - isswf-security: not selected: not relevant to this change.
  - isswf-performance: not selected: not relevant to this change.
  - isswf-observability: not selected: not relevant to this change.
  - isswf-handoff: not selected: not relevant to this change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ba6e0fc0f166ce1cb7a46c7956e4e8088bc65f33
- Referenced input paths: `.factory/initiatives/I0106/plan.md`, `.factory/retrospectives/2026-12-18-i0103-i0105.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0106/jobs/J003/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0106`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0106 start once review passes and the job-tier stamp is on the head.
