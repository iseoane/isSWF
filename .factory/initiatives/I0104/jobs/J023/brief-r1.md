# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J023, r1
- Source issue or request: `.factory/initiatives/I0104/plan.md`, decision of 2026-12-17 (Codegraph on a linked worktree); accepted by the operator ("Ok").
- Trusted authorization reference: I0104 started and approved by the operator; operator 2026-12-17 in conversation ("Ok ambas iniciativas están aprobadas así que puedes avanzar con todo").
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j023` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J023-r1
- Memory and index: Engram project `isswf`; Codegraph optional (on the primary checkout only).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: On Claude and Pi, a `codegraph_explore` call whose `projectPath` lies inside a linked Git worktree (its `.git` is a file) is refused before it runs, and the refusal names the primary checkout to use. A call with no `projectPath`, or with one inside the primary checkout, passes unchanged.
- Why this work is needed: the coordinator queried Codegraph on a linked worktree, which has no index, and got empty or misleading answers; a remembered rule did not prevent it.
- Objective (plan): A Codegraph call on a linked worktree is refused with the primary checkout to use.
- Size: S.

## Scope and acceptance

- Included: a small pure core module under `tools/` that decides the verdict from a tool name, its input and a filesystem read seam; the Claude `tool.call` hook in `hooks/register.tsx`; a Pi extension hook (the command-guard extension or a sibling under `tools/`, packaged through `tools/factory-package.mjs` if new); tests; en/es guides and the Claude and Pi host guides where tool guards are listed.
- Explicit exclusions: other I0104 jobs; indexing, rebuilding or configuring Codegraph; any other MCP tool.
- Acceptance criteria:
  1. The observable outcome above, for the Claude tool name of the Codegraph explore tool (MCP-prefixed, for example `mcp__codegraph__codegraph_explore` and plugin-prefixed variants) and the Pi tool name.
  2. The worktree test is that the nearest `.git` at or above `projectPath` is a file whose `gitdir:` points into another repository's `worktrees/` directory; the primary checkout is that repository's working tree. A path outside any Git checkout passes. A fault in the check fails open, like the other guards.
  3. Tests without a model call cover Linux and Windows path forms (drive letters, backslashes), an omitted `projectPath`, the primary checkout, a linked worktree, a subdirectory of a linked worktree and a non-Git path.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (confirm before editing):
  - `hooks/register.tsx` around line 755: the single `tool.call` hook serving the command, dispatch and record guards; add the Codegraph check there and keep it failing open.
  - `tools/isswf-command-guard-pi-extension.mjs`: the Pi guard pattern (registration, fail-open, `git` without a shell).
  - `tools/factory-package.mjs`: Pi resources and native extensions; a new module must be listed.
- Checks and expected evidence: the new core test, `node tests/package-metadata.mjs .` if packaging changes, the hook tests that cover `register.tsx`, `node tooling/quality/check-docs.mjs`, `git diff --check`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the guides state the refusal.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: a new guard core with a read seam.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: tests must show the refusal and the pass cases.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the core verdict has a cheap test seam.
  - isswf-e2e: not selected: no live journey is required.
  - isswf-security: not selected: no trust boundary is widened; the guard only refuses.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5bcfb3e014afa7bfd1974e6e078d4fd8b684eac7
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
