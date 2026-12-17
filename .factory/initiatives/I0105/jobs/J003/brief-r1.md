# Job brief

## Identity and authorization

- Job ID and brief revision: I0105 J003, r1
- Source issue or request: `.factory/initiatives/I0105/plan.md`, Decisions of 2026-12-17 (operator proposal of a running subagents panel).
- Trusted authorization reference: operator 2026-12-17 in conversation ("Ok ambas iniciativas están aprobadas así que puedes avanzar con todo"), I0105 start recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0105-j003` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0105` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0105-J003-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: the director pane lists the running and orphaned `isswf dispatch` runs of every project it shows, grouped by project, with the same line content and liveness rules as the initiatives pane (J002), reusing its reader and view core.
- Why this work is needed: the operator asked for the same view in the director pane ("en el panel del director podiamos hacer lo mismo!").
- Objective (plan): The director panel shows the running subagents of every project.
- Size: S.

## Scope and acceptance

- Included: the director pane in `hooks/register.tsx`, `tools/isswf-director-pane-core.mjs`, `tools/isswf-runs-view-core.mjs` (reuse; extend only to filter by a set of projects), the Pi director surface if one exists, their tests, the en/es operations guide.
- Explicit exclusions: the initiatives pane behavior (J002), the run index format except additive fields, the dispatch guard.
- Acceptance criteria:
  1. The director pane shows, per project it lists, one line per running or orphaned run of that project, grouped under the project, with the J002 line content; finished runs leave; no section when nothing is live.
  2. The same bounded tail read and liveness rules as J002 (reuse, no second implementation); one index read per draw for all projects.
  3. Pi: the same view if the Pi director surface exists, otherwise a recorded limit in the attempt and the guides.
  4. Tests without model calls on Linux and Windows path forms; `node tooling/quality/check-docs.mjs`, `git diff --check` and job-tier verify pass.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-runs-view-core.mjs`: index reading, filtering, line formatting, tail command.
  - `tools/isswf-director-pane-core.mjs`: `directorLines`, `readDirectorRuns`, `readPortfolio`.
  - `hooks/register.tsx`: the director pane draw (~282-344) and the J002 runs section.
- Checks and expected evidence: `node tests/isswf-runs.mjs .`, the director pane tests, `node tools/check-test-budgets.mjs`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the view.
  - isswf-interview: not selected: the operator stated the content.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: reuse of the J002 view core across panes.
  - execution principles: selected: liveness and bounded reads.
  - verification principles: selected: grouped line text must be testable.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: selected: pure grouping and formatting are cheap to test.
  - isswf-e2e: not selected: unit tests cover the render.
  - isswf-security: not selected: paths only, no task text.
  - isswf-performance: selected: one index read and bounded tails per draw.
  - isswf-observability: selected: operational telemetry view.
  - isswf-handoff: not selected: no review handoff change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5f05956731037901ecface1506027257cb5fac7b
- Referenced input paths: `.factory/initiatives/I0105/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002 (integrated, close a4fe63892d4641c88b3186880e56ff84c40ea216).
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0105/jobs/J003/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0105`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0105 start once review passes and the job-tier stamp is on the head.
