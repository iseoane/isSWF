# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J001, r1
- Source issue or request: `.factory/retrospectives/2026-12-15-i0103-partial.md` (proposals accepted by the operator 2026-12-15, "Todas"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: none yet for execution: I0104 is not started. This brief is preparation only; dispatch needs the operator's start of I0104.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j001` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J001-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: Review records are filled from the dispatch result
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.

### Acceptance

- A command writes the V record from a dispatch `out.json`: `Run:` line from the session id, timestamp from startedAt, round and prior reviews from the latest attempt's `Review round`, report from finalText; finding resolutions stay a required stub. The record commits on the first try for a normal review; tests without model calls.

## J002

- Status: pending
- Size: S
- Objective: Dispatch reads the model selection from the primary checkout
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.

### Acceptance

- `isswf dispatch` run from a job worktree uses the primary checkout's `dispatch-selection.json` (or an explicit `--selection`), so a model change on main applies without editing the worktree; tests for both paths and Windows path forms.

## J003

- Status: pending
- Size: M
- Objective: Review preparation replays the recorded RED and GREEN
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.

### Acceptance

- `isswf-review-prepare` runs the attempt's recorded RED and GREEN commands at their commits in detached, bounded worktrees and adds the results to review-checks; a missing or unreproducible pair is reported, not hidden; tests.

## J004

- Status: pending
- Size: S
- Objective: Coordinator sizing rule for dispatch and host-boundary jobs
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.

### Acceptance

- The coordinator's sizing guidance says a job changing dispatch or guards together with a host boundary is at least M with three correction cycles; en/es guides; check-docs passes.

## J005

- Status: pending
- Size: S
- Objective: A dispatch that ends on a refused tool reports its own status
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.

### Acceptance

- When acpx exits 5 with a non-empty final text, `isswf dispatch` reports a distinct status (for example `finished-with-refusal`) instead of `failed`, keeping the exit code visible; tests.

## J006

- Status: pending
- Size: XS
- Objective: Worker timeout follows the brief size.
- Why this work is needed: see the retrospective finding behind this proposal.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-review-prepare.mjs (or a sibling `isswf-review-record` command), tests/isswf-review-prepare.mjs, coordinator review-dispatch reference, en/es operations guide.
- Explicit exclusions: other retrospective proposals (their own jobs); native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The default worker timeout is 60 minutes for M and larger briefs (30 for S and XS), overridable with `--timeout-ms`; tests.
  2. Linux and Windows path handling covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md` (the job changes a data shape or command contract), `.agents/roles/references/tdd.md` where TDD is selected.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` high or Claude Opus medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 2159ed1a342978a41651670933b8f7088255bf0d (head of `initiative/I0103`). If I0103 J008 or its close changes the included paths, write r2 on the new base before dispatch.
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002
- Brief: [brief-r1.md](jobs/J006/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Brief after I0103 closes.
; I0103 closed (merged to main) before start.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
