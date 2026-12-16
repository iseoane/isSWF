# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J011, r2 (new target base after J010 and J018, which changed the included gate core; the base comparison is now specified; operator model choice)
- Source issue or request: `.factory/retrospectives/2026-12-16-i0103.md`, proposal P10, accepted by the operator 2026-12-16 ("si").
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the model choice of 2026-12-16 ("worker nan/glm5.3-flash medium, revisor gpt sol 6.2 medium"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j011` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J011-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: A commit whose files outside the initiatives directory are identical to those of a stamped commit needs no new stamp; any other difference, including a file mode or a deletion, still needs one; `isswf-integrate` and the push gate use the same lookup; negative tests cover each difference.
- Why this work is needed: finding F6 in `.factory/retrospectives/2026-12-16-i0103.md`.
- Objective (plan): The stamp gate accepts code that is already stamped.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-integration-gate-core.mjs, its tests, en/es operations guide.
- Explicit exclusions: other I0104 jobs. Native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Checks and expected evidence: the integration gate tests, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a gate must keep refusing unverified code.
  - isswf-debug: not selected: the cause is known and reproduced.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: the gate decides what merges without a new run.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): 1a864a506dce44d9e8cb2d70a172f9e1b3df3228
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None.
- Base comparison: a stamp also depends on the checks its diff selected. An existing stamp counts for a commit only when both the commit's tree and the tree of the base the stamp's checks were selected against are identical, outside the initiatives directory, to those of the commit to admit and its own base; when the base differs in code, a new stamp is needed. Say in the attempt how the lookup finds the base the stamp recorded, and refuse when it cannot.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection: `nan/glm5.3-flash` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain; this is guard code, so ask the operator then.
