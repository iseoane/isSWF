# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J021, r1
- Source issue or request: `.factory/initiatives/I0104/plan.md`, Decisions of 2026-12-17 (computed flow selector; J020 and J021 use it).
- Trusted authorization reference: I0104 start and the operator resumption of 2026-12-17 ("continua con la iniciativa", "paraleliza lo que puedas") in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j021` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Fable 5.2 medium, the operator worker trial) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J021-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: one command closes a reviewed job. Before it runs any check or changes anything, it lists together every missing step: records on the base, stamp, review coverage and push access. A `light` job (per `tools/isswf-flow.mjs`) integrates without a review record when its attempt holds the criterion-to-test map, a negative control and the job-tier stamp. A `full` job still needs its review.
- Why this work is needed: closing a job today fails one refusal at a time (`tools/isswf-integrate.mjs`), and `isswf-verify` reports an unusable `--base` only after it ran every check.
- Objective (plan): One command closes a reviewed job and reports every missing step at once.
- Size: M.

## Scope and acceptance

- Included: `tools/isswf-integrate.mjs`, `tools/isswf-delivery-core.mjs`, `tools/isswf-verify.mjs`, their tests under `tests/`, `tools/isswf-flow.mjs` (read only unless a shared helper is needed), the en/es operations guide.
- Explicit exclusions: other I0104 jobs; the shell guards' rules (`tools/isswf-records-push-guard-core.mjs`, `tools/isswf-integration-gate-core.mjs`); live GitHub calls in tests.
- Acceptance criteria:
  1. A `light` job integrates without a review record when its attempt holds the criterion-to-test map, a negative control and the job-tier stamp; a `full` job still needs its review.
  2. The close preflight lists together all missing steps (records on the base, stamp, review coverage, push access) before it runs any check or changes anything. The command publishes records missing on the base under the records-only grant.
  3. It runs the job tier with the base that can be stamped, then integrates and closes. `isswf-verify` refuses at the start, not after the checks, a `--base` that cannot give a stamp when one is wanted. On Windows it can run in a configured WSL clone.
  4. Tests without model calls cover Linux and Windows path forms; Claude and Pi hosts considered; `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-integrate.mjs:221-311`: `integrate`, whose refusals return one at a time (`primary-not-on-base` … `records-push-not-granted`, `worktree-dirty`).
  - `tools/isswf-delivery-core.mjs`: `deriveState` and `refusalFor`, where a review is required before `covered`.
  - `tools/isswf-verify.mjs:262-276`: `writeStamp` warns after the run when the base cannot give a job stamp.
  - `tools/isswf-flow.mjs`: the computed `light`/`full` flow from J019.
  - `tests/isswf-integrate.mjs` and `tests/support/integrate-fixture.mjs`: fixtures with local bare repositories and a fake `gh`.
- Checks and expected evidence: `node tests/isswf-integrate.mjs .`, `node tests/isswf-verify.mjs .`, `node tests/isswf-flow.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the command.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract.
  - execution principles: selected: the command publishes records and merges; resumption after a partial failure matters.
  - verification principles: selected: a light close must not skip the evidence a review would check.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: fixtures give a cheap behavioral seam.
  - isswf-e2e: not selected: internal tool change.
  - isswf-security: selected: the command pushes to the base branch under a grant.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: coverage and review handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b84eb41cc6be35fce534656dea395792d79915d5
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J019 (integrated).
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0104/jobs/J021/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: Fable 5.2 medium, set on the job branch for the operator's worker trial.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
