# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J016, r2
- Source issue or request: `.factory/initiatives/I0103/plan.md`, Proposals, fifth item; accepted by the operator 2026-12-16.
- Trusted authorization reference: I0104 start and the operator resumption of 2026-12-17 ("continua con la iniciativa", "paraleliza lo que puedas") in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j016` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J016-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: `isswf-verify --tier initiative` treats a base-approved check whose test file the candidate removed as the job tier does: `not run`, naming the file, when the candidate's manifest no longer lists the row, so the run can write its stamp; a row the candidate still lists fails, naming the file and the row; a `--record` run never counts such a check as passed.
- Why this work is needed: `.factory/initiatives/I0103/plan.md`, Proposals, fifth item.
- Objective (plan): The initiative tier accepts a retired test.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-verify.mjs, tests/isswf-verify.mjs, tests/isswf-verify-records.mjs, en/es operations guide.
- Explicit exclusions: other I0104 jobs; the close gate (`tools/isswf-plan-commit-guard-core.mjs`); the diff narrowing, which stays in the job tier only.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Negative tests for the initiative tier: a removed test whose row is kept, a renamed test, a removed file that is not a test, and a candidate without a manifest.
  3. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-verify.mjs:341-356`: the removed-test rule, limited to `--tier job`.
  - `tools/isswf-verify.mjs:265-268`: `writeStamp` accepts a check in `unselected` as `not run`.
  - `tests/isswf-verify.mjs:61-97`: the job-tier cases to mirror.
  - `docs/en/operations.md:366,370,371` and the same lines in `docs/es/operations.md`.
- Checks and expected evidence: `node tests/isswf-verify.mjs .`, `node tests/isswf-verify-records.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the tier.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code and the pinned packages.
  - design principles: selected: the job changes a command contract.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a stamp must not vouch for a test that did not run.
  - isswf-debug: not selected: the cause is known from the source.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; no new user journey.
  - isswf-security: not selected: no trust boundary change.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 00664bc892f8f5bfd784d9684c2ee3eab6b304d2 (head of `initiative/I0104`, after J012 changed tools/isswf-verify.mjs).
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/initiatives/I0103/plan.md`.
- Pending decisions: None.
- Note: Found by reading the source, not observed as a failure. Low priority: the integration gate also accepts a job-tier stamp (`tools/isswf-integration-gate-core.mjs:10`). J012 changes the same tool, so do not run both in parallel.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
