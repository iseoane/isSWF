# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J010, r2 (r1 named the Pi worker and the earlier base; r2 sets the worker, the base, the reading map and the guide texts to update)
- Source issue or request: `.factory/retrospectives/2026-12-16-i0103.md`, proposal P9, accepted by the operator 2026-12-16 ("si").
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j010` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on Claude Sonnet medium through `node tools/isswf-dispatch.mjs --agent claude` (operator choice of 2026-12-16: this machine has no `nan` provider).
- Coordinator-assigned ID; do not reuse it: I0104-J010-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: In the plan editor and the plan parser, a job section ends at the next level-2 heading, whatever it is; closing the last job of a plan followed by `## Proposals` puts the evidence under the job; text under another section never counts as job evidence; every existing plan in the repository still parses, or the ones that do not are listed and fixed.
- Why this work is needed: finding F5 in `.factory/retrospectives/2026-12-16-i0103.md`.
- Objective (plan): Closing the last job writes its evidence under that job.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-plan-edit-core.mjs, tools/isswf-plan-core.mjs, tests/isswf-plan-edit.mjs, tests/plan-records.mjs, the sentence about `## Proposals` in `.agents/skills/isswf-coordinator/references/records.md`, any equal statement elsewhere, tooling/quality/stale-statements.json, en/es operations guide if its text changes.
- Explicit exclusions: other I0104 jobs. Native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-plan-core.mjs:106-128`: `parsePlan`; `current` and `section` change only at a job heading, so later sections count as the last job's.
  - `tools/isswf-plan-core.mjs:83`: another scan that stops at a job heading; check whether it needs the same rule.
  - `tools/isswf-plan-edit-core.mjs:30-36`: `locate`; a job ends only at the next job heading. `appendEvidence` (65-83) and `setField` (51-63) use it.
  - `.agents/skills/isswf-coordinator/references/records.md:26`: says the parser reads a `## Proposals` section below the first job as part of the last job; this becomes false.
- Edge to keep: a job heading after another section still starts a job, and a duplicate job or field is still refused.
- Coordinator's simulation (2026-12-16, parser change only, every plan in `.factory/initiatives/`): no plan stops parsing; twelve plans lose evidence items that belonged to another section, and each of their jobs keeps at least one. The worker repeats the run with the real change and reports the count.
- The plans under `.factory/initiatives/` are coordinator records: do not edit them on this branch.
- Checks and expected evidence: the plan editor and parser tests, `node tests/plan-records.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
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
  - isswf-security: not selected: no trust boundary change.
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
- Target codebase base (full Git SHA): 4d2ad91378f47445222462790d10683d685aceab (head of `initiative/I0104`).
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None.
- Note: Reproduction: the J010 close of I0103, commit a4b349e1.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` Claude `sonnet`, `medium`; `isswf-reviewer` Pi `openai-codex/gpt-6.2-sol`, `high`.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
