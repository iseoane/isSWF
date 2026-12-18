# Job brief

## Identity and authorization

- Job ID and brief revision: I0107 J001, r1
- Source issue or request: `.factory/initiatives/I0107/plan.md`, Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0107-j001` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0107` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0107-J001-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: in the Claude initiatives pane, the Claude director pane and the Pi extension, each live run shows a first line with initiative/job, role, model and effort, elapsed time, abbreviated tokens (`12.3k`, `1.2M`) and cost, and a second dimmed line with its last action, both cut to the pane width; an orphaned run stays marked.
- Why this work is needed: Operator, with a screenshot of the running subagents section: "podemos mejorar la visibilidad???"; the current single line wraps and mixes the identity with the action.
- Objective (plan): Each running subagent reads as one compact line with its activity below
- Size: M (three surfaces over Claude and Pi).

## Scope and acceptance

- Included: `tools/isswf-runs-view-core.mjs` (`runLine` returns the two parts, a token abbreviation helper), `hooks/register.tsx` (the initiatives pane and director pane render), `tools/isswf-director-pane-core.mjs`, `tools/isswf-initiatives-pi-extension.mjs`, their tests (`tests/isswf-runs.mjs`, `hooks/register.test.tsx`, director and Pi tests), the en/es guides.
- Explicit exclusions: run discovery, liveness and the tail read; other pane sections.
- Acceptance criteria:
  1. `runLine` (or a sibling) yields the summary line and the action line separately; tokens are abbreviated (below 1000 as is, then one decimal `k`, then `M`), locale-independent; parts the record lacks are left out.
  2. The Claude initiatives pane and the director pane render the action line with `dimColor` under its run, both lines truncated to the pane width instead of wrapping; no action means no second line.
  3. The Pi extension shows the same two lines, the second dimmed with the theme the extension already uses, or records the limit in the attempt and guides.
  4. Tests without model calls cover the abbreviation, the two-line output, truncation and an orphaned run; `claude plugin test` passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-runs-view-core.mjs:179-206` (`ENGLISH`, `grouped`, `elapsed`, `runLine`).
  - `hooks/register.tsx:488-520` (`lineOfRuns`, `runLines`, director subagents) and the render that prints those lines.
  - `tools/isswf-director-pane-core.mjs:301-360` (`runLines`, `subagentLines`).
  - `tools/isswf-initiatives-pi-extension.mjs:78-95`, `:146-165` (draw).
- Checks and expected evidence: `node tests/isswf-runs.mjs .`, the director and Pi extension tests, `node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the view.
  - isswf-interview: not selected: not relevant to this change.
  - researcher: not selected: not relevant to this change.
  - design principles: selected: one formatter shared by three surfaces.
  - execution principles: not selected: not relevant to this change.
  - verification principles: selected: the line text must be testable.
  - isswf-debug: not selected: not relevant to this change.
  - isswf-tdd: selected: formatting is pure.
  - isswf-e2e: not selected: not relevant to this change.
  - isswf-security: not selected: not relevant to this change.
  - isswf-performance: not selected: not relevant to this change.
  - isswf-observability: not selected: not relevant to this change.
  - isswf-handoff: not selected: not relevant to this change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ba6e0fc0f166ce1cb7a46c7956e4e8088bc65f33
- Referenced input paths: `.factory/initiatives/I0107/plan.md`, `.factory/retrospectives/2026-12-18-i0103-i0105.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0107/jobs/J001/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0107`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, three correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0107 start once review passes and the job-tier stamp is on the head.
