# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J012, r2 (new target base; coordinator inline; job tier in WSL)
- Source issue or request: `.factory/retrospectives/2026-12-16-i0103.md`, proposal P11, accepted by the operator 2026-12-16 ("si").
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator's request of 2026-12-17 to advance an XS job while the J013 worker runs, recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j012` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: coordinator inline, because the job is XS (planning reference, size rule).
- Coordinator-assigned ID; do not reuse it: I0104-J012-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: On Windows, `isswf-verify` starts its checks with the variable spelled `Path` and no second spelling; other platforms are unchanged; a test covers it.
- Why this work is needed: finding F8 in `.factory/retrospectives/2026-12-16-i0103.md`.
- Objective (plan): Windows local checks see the variable as PowerShell spells it.
- Size: XS.

## Scope and acceptance

- Included: tools/isswf-verify.mjs, tests/isswf-verify.mjs, en/es operations guide.
- Explicit exclusions: other I0104 jobs.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes (in WSL).
- Reading map: `tools/isswf-verify.mjs:146-173` (`execute`, the only place that starts a check; it passes no `env` today), `tests/support/verify-fixture.mjs` (`verifyProcess`), `docs/en/operations.md`, Verification runner, and its Spanish mirror.
- Checks and expected evidence: `node tests/isswf-verify.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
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
- Test coverage of the acceptance: one test starts the runner with `PATH` and reads the names the check receives, natively on Windows and on Linux. The review is combined and short.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` low, the operator's choice of 2026-12-17), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): 2f362c74804a8d909d41d58729861557e4cf7460
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None.
- Note: Windows only: needs a native Windows run (or windows-latest CI) as evidence. Low priority.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: none; the coordinator session.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: no worker launch, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
