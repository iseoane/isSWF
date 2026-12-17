# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J005, r2
- Source issue or request: `.factory/retrospectives/2026-12-15-i0103-partial.md`, proposals accepted by the operator 2026-12-15 ("Todas"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: I0104 started by the operator; A/B worker trial: operator 2026-12-17 in conversation ("Ok haz la prueba"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on its own branch in its own worktree only (`i0104-j005` for arm A, `i0104-j005b` for arm B); no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection through `node tools/isswf-dispatch.mjs` from each arm's worktree. A/B trial: arm A Sonnet medium, arm B Sonnet high, same brief and base; both are reviewed; only the better arm integrates and the other branch is discarded.
- Coordinator-assigned ID; do not reuse it: I0104-J005-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: When acpx exits 5 with a non-empty final text, `isswf dispatch` reports a distinct status (for example `finished-with-refusal`) instead of `failed`, keeping the exit code visible; tests.
- Why this work is needed: see the retrospective finding behind this proposal in `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Objective (plan): A dispatch that ends on a refused tool reports its own status.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-dispatch-core.mjs, tests/isswf-dispatch.mjs, en/es operations guide.
- Explicit exclusions: other I0104 jobs; native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: existing test seams are enough.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: not selected: no trust boundary change.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): cb7c1dbec3d582a4be59e84f12b7b995d57fdd46
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record (arm A `A001.md`, arm B `A002.md`).

## Execution and checkpoints

- Requested model and effort: arm A `sonnet` medium, arm B `sonnet` high (set on each arm's branch; restored before integration).
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
