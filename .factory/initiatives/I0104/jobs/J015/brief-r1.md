# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J015, r1
- Source issue or request: `.factory/initiatives/I0103/plan.md`, Proposals, second item; accepted by the operator 2026-12-16.
- Trusted authorization reference: none yet for execution: I0104 is not started. This brief is preparation only; dispatch needs the operator's start of I0104.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j015` in its worktree only; no package installs, no live model dispatches. Coordinator: up to four live Claude dispatches by the coordinator; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J015-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-debug, isswf-tdd, isswf-e2e, isswf-security, isswf-handoff.

## Objective

- Observable outcome: A Claude researcher or planner whose checkout is outside the factory root can Read the factory root's `.agents/` directory, through the same single rule the reviewer has, and nothing else outside its checkout; worker and Pi launches are unchanged.
- Why this work is needed: `.factory/initiatives/I0103/plan.md`, Proposals, second item.
- Objective (plan): Claude researcher and planner can read the factory methodology.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-dispatch-core.mjs, tests/isswf-dispatch.mjs, tests/isswf-dispatch-read-rules.mjs, tests/e2e/isswf-dispatch-live.mjs, `.agents/hosts/claude-code.md`, en/es operations guide.
- Explicit exclusions: other I0104 jobs; any Read rule for the factory root itself, `.factory/`, `tools/` or the root's parent.
- Acceptance criteria:
  1. Before the change, one live dispatch of a Claude researcher or planner outside the factory root shows whether the Read of `.agents/` is refused. If it is not refused, stop and report: the job has no reason.
  2. The observable outcome above. Tests without a model call cover the exact rule list for both roles, the absence of wider rules and the `read-rule-path-refused` refusal before any record directory exists.
  3. After the change, the same live dispatch reads its role files and is refused a file outside the checkout and `.agents/`.
  4. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  5. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-dispatch-core.mjs:142-153`: `claudeReadRule`, the helper to reuse.
  - `tools/isswf-dispatch-core.mjs:189-195`: the `.agents/` rule, built only for a reviewer.
  - `tools/isswf-dispatch-core.mjs:750-757`: the role condition of the launch.
  - `.agents/hosts/claude/agents/isswf-researcher.md` and `isswf-planner.md`: both require files under `.agents/` and block without them.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .`, the live dispatches, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the host guide and en/es guides describe the reads.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code and the pinned packages.
  - design principles: selected: the launch contract changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: the failure is an inference and must be reproduced first.
  - isswf-debug: selected: the suspected refusal needs a reproduction.
  - isswf-tdd: selected: the rule list has a cheap test seam.
  - isswf-e2e: selected: the live delegation suite gains the case.
  - isswf-security: selected: the job grants a read outside the checkout.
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
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/initiatives/I0103/plan.md`.
- Pending decisions: None.
- Note: The failure was inferred from the reviewer's and was never tested. The operator allowed this same Read for the reviewer on 2026-12-15 (I0103 plan). J014 may change how Claude tool rules are passed; check this brief against its result before dispatch.

## Dependencies and ownership

- Dependencies: J014.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles; up to four live Claude dispatches by the coordinator.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain; this is boundary code, so ask the operator then.
