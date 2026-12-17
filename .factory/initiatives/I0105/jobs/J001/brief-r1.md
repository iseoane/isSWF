# Job brief

## Identity and authorization

- Job ID and brief revision: I0105 J001, r1
- Source issue or request: `.factory/initiatives/I0105/plan.md`, Decisions of 2026-12-17 (operator proposal of a running subagents panel).
- Trusted authorization reference: operator 2026-12-17 in conversation ("podriamos arrancar en paralelo el I0105?", "asi avanzamos en ambas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0105-j001` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0105` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0105-J001-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: `isswf dispatch` writes `run.json` in its record directory before it launches the agent. The file holds the project, initiative, job, role, agent, model, effort, start time, pid and task file. A small exported reader tells running, finished and orphaned runs apart from `run.json`, the pid and `result.json` alone, never by matching process names.
- Why this work is needed: the coordinator and the operator cannot see which subagents are running; process-name loops matched themselves and ran for 1h41 in I0104.
- Objective (plan): A dispatch run records who it is and how it runs when it starts.
- Size: S.

## Scope and acceptance

- Included: `tools/isswf-dispatch-core.mjs`, `tools/isswf-dispatch.mjs`, a reader module under `tools/` (for example `tools/isswf-runs-core.mjs`), `tests/isswf-dispatch.mjs` or a new focused test, the en/es operations guide.
- Explicit exclusions: the panel (`hooks/register.tsx`) and the director, which are J002 and J003; the dispatch guard conditions.
- Acceptance criteria:
  1. `run.json` is written in the record directory before the agent launches, with the fields above; the initiative and job come from the task's brief line when it names `.../initiatives/<I>/jobs/<J>/...`, and are absent otherwise.
  2. The reader classifies a record directory as `running` (pid alive, no `result.json`), `finished` (`result.json` present) or `orphaned` (pid gone, no `result.json`), and lists the runs under a directory. Pid liveness uses a signal-0 check or its Windows equivalent, never process names.
  3. Tests without model calls cover the three states and Linux and Windows path forms; Claude and Pi hosts considered.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-dispatch-core.mjs:651-664`: `dispatch` and `runDispatch`.
  - `tools/isswf-dispatch-core.mjs:704-760`: the selection read and the record directory files (`stderr.log`, `result.json`), where `run.json` belongs.
  - `tests/isswf-dispatch.mjs`: fixtures with a stand-in acpx.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, the new reader test, `node tools/check-test-budgets.mjs`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the record.
  - isswf-interview: not selected: the operator stated the panel content.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: a new on-disk contract read by J002 and J003.
  - execution principles: selected: liveness and orphan detection.
  - verification principles: selected: the states must be observable in tests.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: selected: cheap fixtures exist.
  - isswf-e2e: not selected: no user journey yet.
  - isswf-security: not selected: the record holds no secret; the task text is not copied.
  - isswf-performance: not selected: no budget.
  - isswf-observability: selected: the record is operational telemetry.
  - isswf-handoff: not selected: no review handoff change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 6317abd0e7773689f1f4ee15398060e6f22f484f
- Referenced input paths: `.factory/initiatives/I0105/plan.md`.
- Pending decisions: None.
- Note: I0104 J020 also changes `tools/isswf-dispatch*.mjs`; the conflict is resolved when the second initiative reaches main.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0105/jobs/J001/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0105`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0105 start once review passes and the job-tier stamp is on the head.
