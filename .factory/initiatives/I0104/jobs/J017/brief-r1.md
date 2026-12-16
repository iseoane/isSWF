# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J017, r1
- Source issue or request: `.factory/initiatives/I0103/plan.md`, Proposals, third item; `.factory/initiatives/I0103/jobs/J008/A001.md`, fix 5 and unresolved item b; accepted by the operator 2026-12-16.
- Trusted authorization reference: none yet for execution: I0104 is not started. This brief is preparation only; dispatch needs the operator's start of I0104.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j017` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J017-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-debug, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: On Windows, a dispatch timeout that fires while acpx is still starting stops every process of the run, or reports `cleanup: unknown` when it cannot confirm that; it never reports `confirmed` with a survivor, stops no process outside the run, and the wait stays bounded; the other platforms are unchanged.
- Why this work is needed: `.factory/initiatives/I0103/plan.md`, Proposals, third item; `.factory/initiatives/I0103/jobs/J008/A001.md`, fix 5 and unresolved item b.
- Objective (plan): A timeout during acpx startup leaves no process on Windows.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-dispatch-core.mjs, tests/isswf-dispatch.mjs, en/es operations guide.
- Explicit exclusions: other I0104 jobs; the default timeouts (J006).
- Acceptance criteria:
  1. The observable outcome above, with a native Windows test that fires the timeout during startup, repeated enough times to show the race, and checks the real processes.
  2. Tests without a model call cover a kill that fails once and then succeeds, one that never succeeds, and the bound on the wait.
  3. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-dispatch-core.mjs:289-311`: `killTree`; Windows makes one `taskkill /T /F` call and confirms only on exit 0.
  - `tools/isswf-dispatch-core.mjs:795-807`: the timeout, the grace period and the release of the child.
  - `tests/isswf-dispatch.mjs:1307-1313`: the Windows case waits 9000 ms to avoid the race.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .` on native Windows, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the cleanup result.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code and the pinned packages.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: selected: the fix may repeat a stop operation.
  - verification principles: selected: the failure is a race and needs repeated evidence.
  - isswf-debug: selected: the race must be reproduced before the fix.
  - isswf-tdd: selected: the stop function can be replaced in tests.
  - isswf-e2e: not selected: internal tool change; no new user journey.
  - isswf-security: not selected: no trust boundary change.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` high or Claude Opus medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0b1e69ff6cbd41c18f5e84609447e533c4cbdae4 (main after I0103). If another I0104 job changes the included paths first, write r2 on the new base before dispatch.
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/initiatives/I0103/plan.md`.
- Pending decisions: None.
- Note: Needs a native Windows run. Low priority: survivors were seen only when dispatch ran in-process; A001 reports that the exit of the command line tool ends them. About 6 of 10 stops failed during startup in that attempt. Do not run in parallel with another job that changes `tools/isswf-dispatch-core.mjs` (J001, J002, J005, J006, J014, J015 may).

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
