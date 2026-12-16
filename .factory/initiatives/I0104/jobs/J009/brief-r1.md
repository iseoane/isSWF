# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J009, r1
- Source issue or request: `.factory/retrospectives/2026-12-16-i0103.md`, proposal P8, accepted by the operator 2026-12-16 ("si").
- Trusted authorization reference: none yet for execution: I0104 is not started. This brief is preparation only; dispatch needs the operator's start of I0104.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j009` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J009-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: The guards resolve a literal assignment made earlier in the same command (`R=C:/x; cd $R && git commit`), so the plan, record and branch guards check that commit; a `git commit` whose directory stays unresolved is refused when the session checkout has staged initiative records, naming the literal-path form; other commands keep their current behavior; negative tests cover quoted, reassigned and computed values.
- Why this work is needed: findings F3 and F4 in `.factory/retrospectives/2026-12-16-i0103.md`.
- Objective (plan): Shell guards check a commit whose directory is a variable.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-command-core.mjs, tools/isswf-branch-guard-core.mjs, tools/isswf-plan-commit-guard-core.mjs, their tests, en/es operations guide.
- Explicit exclusions: other I0104 jobs. Native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Checks and expected evidence: the guard tests of the changed files, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a defect with a reproduction.
  - isswf-debug: not selected: the cause is known and reproduced.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: guard parsing decides what is checked; abuse and negative cases needed.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` high or Claude Opus medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0b1e69ff6cbd41c18f5e84609447e533c4cbdae4 (main after I0103). If another I0104 job changes the included paths first, write r2 on the new base before dispatch.
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None.
- Note: The reproduction is in F3: commit e5172648 with a literal path is refused, with `$R` it is allowed. J007 also changes the commit guard: do not run both at once.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain; this is guard code, so ask the operator then.
