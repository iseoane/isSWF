# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J003, r2 (new target base; reviewer default and effort added by the operator)
- Source issue or request: `.factory/retrospectives/2026-12-15-i0103-partial.md`, proposals accepted by the operator 2026-12-15 ("Todas"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator's go of 2026-12-17 ("adelante! y si puedes parelelizar hazlo!"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j003` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0104-J003-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security, isswf-handoff.

## Objective

- Observable outcome: `isswf-review-prepare` runs the attempt's recorded RED and GREEN commands at their commits in detached, bounded worktrees and adds the results to review-checks; a missing or unreproducible pair is reported, not hidden; tests.
- Why this work is needed: see the retrospective finding behind this proposal in `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Objective (plan): Review preparation replays the recorded RED and GREEN.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-review-prepare.mjs, tools/isswf-handoff*.mjs, tests/isswf-review-prepare.mjs, reviewer and coordinator references, en/es guides, .agents/roles/reviewer.md, .agents/roles/references/review-convergence.md, .factory/templates/review.md, tools/isswf-record-check-core.mjs and its test, `.factory/dispatch-selection.json` (the Pi and Claude `isswf-reviewer` effort to `low`), `.factory/verification.json`.
- Explicit exclusions: other I0104 jobs; native Windows runs beyond tests with Windows path forms. tools/isswf-dispatch-guard-core.mjs and the coordinator skill (J019 edits them in parallel).
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
  4. The reviewer reports every real defect in one round by default, without the task asking for it: the rule stands in the reviewer profile in one short paragraph, moved from `review-convergence.md`, not copied. "Real" means an input that this project's tools, files or Git history can produce.
  5. The review template has the field `Defect classes swept:`, one entry per finding class with the sibling cases checked. The record check refuses a new review record with a `fail` verdict and an empty or template field; records committed before the rule are not affected.
  6. The `isswf-reviewer` entries of `.factory/dispatch-selection.json` have effort `low`, in a commit of its own.
  7. The reviewer gets, in the checks block, the result of every check the brief names, with no `not-in-brief` skip for a command the brief writes in code spans; a check that did not run says why.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: selected: detached worktrees per replay must be bounded and cleaned up.
  - verification principles: selected: the job produces replay evidence.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: prepare runs recorded commands.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` from the primary checkout (Pi `openai-codex/gpt-6.2-sol` low), handoff from `isswf-review-prepare` with a dedicated `--out`; every real defect in one round; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): f89cfa52eb386166aa8c4a2182938040be888516
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. J001 was listed only because both edit `tools/isswf-review-prepare.mjs`; J001 now follows J003 and gets a revised brief.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
