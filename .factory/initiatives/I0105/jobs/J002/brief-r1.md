# Job brief

## Identity and authorization

- Job ID and brief revision: I0105 J002, r1
- Source issue or request: `.factory/initiatives/I0105/plan.md`, Decisions of 2026-12-17 (operator proposal of a running subagents panel).
- Trusted authorization reference: operator 2026-12-17 in conversation ("podriamos arrancar en paralelo el I0105?", "asi avanzamos en ambas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0105-j002` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0105` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0105-J002-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: in Claude Code, the initiatives panel shows, above the initiatives, one line per running or orphaned `isswf dispatch` run, with initiative, job, role, model and effort, elapsed time, tokens and cost so far, and the last action. Finished runs leave the list.
- Why this work is needed: the operator cannot see which subagents are running, nor how long or how much they cost, without asking the coordinator.
- Objective (plan): The initiatives panel shows the running subagents above the initiatives.
- Size: M.

## Scope and acceptance

- Included: `hooks/register.tsx` (the initiatives pane), `tools/isswf-runs-core.mjs` (J001 reader: add a tail reader and discovery), `tools/isswf-dispatch-core.mjs` only for run discovery, a Pi surface only if one exists, their tests under `tests/`, the en/es operations guide.
- Explicit exclusions: the director pane (J003); the dispatch guard conditions; the `run.json` fields J001 defined, except additive ones.
- Discovery decision (coordinator): record directories are chosen per launch, so the pane cannot find them by scanning. `isswf dispatch` also registers each run in one per-user index under the user data directory that `defaultAcpxPrefix` already resolves (`$XDG_DATA_HOME` or `~/.local/share`, Windows `%LOCALAPPDATA%`), for example `isswf/runs/index/<dispatchId>.json` pointing at the record directory; the pane lists the indexed runs of the current project and prunes entries whose record directory is gone. A simpler equivalent that needs no scan of arbitrary paths is acceptable; record the choice.
- Acceptance criteria:
  1. The pane lists one line per running or orphaned run of the current project above the initiatives, with initiative, job, role, model and effort, elapsed time, tokens and cost so far, and the last action; finished runs leave the list; with no live run the section is absent.
  2. Tokens, cost and last action come from the end of `stream.ndjson`, read with a bounded tail (no whole-file read); a missing or partial last line is tolerated.
  3. Liveness reuses the J001 reader; process names are never matched.
  4. Pi: build the same view if Pi exposes a pane or widget surface the package already uses; otherwise record the limit in the attempt and the en/es guides.
  5. Tests without model calls cover discovery, tail parsing and the line text on Linux and Windows path forms; `node tooling/quality/check-docs.mjs`, `git diff --check` and job-tier verify pass.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-runs-core.mjs`: `briefIdentity`, `classifyRun`, `listRuns`.
  - `tools/isswf-dispatch-core.mjs:520-540` (user data directory) and around the `run.json` write (~778).
  - `hooks/register.tsx`: the pane draw and the existing `runs` labels (~95, ~142, ~174-206); `tools/isswf-run-usage-core.mjs` for usage parsing that may be reused.
- Checks and expected evidence: `node tests/isswf-runs.mjs .`, `node tests/isswf-dispatch.mjs .`, the pane tests that cover `hooks/register.tsx`, `node tools/check-test-budgets.mjs`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the view.
  - isswf-interview: not selected: the operator stated the content.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: a discovery index read by J003.
  - execution principles: selected: liveness and bounded reads.
  - verification principles: selected: line text must be testable.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: selected: pure parsing and formatting are cheap to test.
  - isswf-e2e: not selected: the pane render is covered by unit tests.
  - isswf-security: not selected: the index holds paths only, no task text.
  - isswf-performance: selected: the tail read must stay bounded per draw.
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
- Target codebase base (full Git SHA): 0113d38d06c451a3dc80ea04a180b1ef83c32a8a
- Referenced input paths: `.factory/initiatives/I0105/plan.md`.
- Pending decisions: None.
- Note: I0104 J020 also changes `tools/isswf-dispatch*.mjs`; the conflict is resolved when the second initiative reaches main.

## Dependencies and ownership

- Dependencies: J001 (integrated, close 2b3787f356d442ff56872345e2f394415a76093c).
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0105/jobs/J002/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0105`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0105 start once review passes and the job-tier stamp is on the head.
