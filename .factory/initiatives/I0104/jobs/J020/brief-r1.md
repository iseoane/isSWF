# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J020, r1
- Source issue or request: `.factory/initiatives/I0104/plan.md`, Decisions of 2026-12-17 (computed flow selector; J020 and J020 use it).
- Trusted authorization reference: I0104 start and the operator resumption of 2026-12-17 ("continua con la iniciativa", "paraleliza lo que puedas") in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j020` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet high, the operator worker trial) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J020-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: `isswf-review-prepare` writes the complete reviewer task file and prints the exact dispatch command, so the coordinator types no parameter by hand. The task file holds one trusted factory root, the envelope lines, the round, the prior reviews and the report rules. Dispatch refuses, before any model call, a task that names another factory root. Preparation refuses, before any model call, a round the record check would refuse afterwards, and focused checks whose recorded commit has other code than the candidate.
- Why this work is needed: in I0104 the coordinator hand-built reviewer tasks; wrong attempt paths, identity lines and report formats cost re-runs and manual record fixes.
- Objective (plan): Review preparation writes the whole launch, so no parameter is typed by hand.
- Size: M.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs`, `tools/isswf-handoff.mjs` (prompt lines), `tools/isswf-dispatch-core.mjs` (factory-root refusal), their tests, the en/es operations guide.
- Explicit exclusions: other I0104 jobs; the record templates; live model calls in tests.
- Acceptance criteria:
  1. `isswf-review-prepare prepare` writes a task file with the prompt lines, the trusted factory root, role and child-context paths, the selected methodology, the attempt under review, the report format rules (first line `# Review report`, template labels, `I<n>/J<n>, V<n>` identity, bare verdicts), and prints the `isswf-dispatch` command that launches it with a fresh record directory.
  2. Dispatch refuses, before any model call, a task whose factory-root line names a root other than the trusted one.
  3. Preparation refuses, before any model call, a round the record check would refuse afterwards (for example a re-run on another candidate), and focused checks whose recorded commit has other code than the candidate.
  4. Tests without model calls cover Linux and Windows path forms; Claude and Pi hosts considered; `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-review-prepare.mjs:128-170`: `prepareReview`, which returns `promptLines` and creates the record.
  - `tools/isswf-review-prepare.mjs:72-120`: `briefTargetBase`, `namedChecks`, `rejectedRecords`.
  - `tools/isswf-handoff.mjs:64`: `reviewHandoff`, which builds the prompt lines.
  - `tools/isswf-dispatch-core.mjs:660-760`: `runDispatch` guard conditions before launch.
  - `tests/isswf-review-prepare.mjs` (or the closest existing test) and `tests/isswf-dispatch.mjs`.
- Checks and expected evidence: the review-prepare test, `node tests/isswf-dispatch.mjs .`, `node tests/isswf-handoff.mjs .`, `node tools/check-test-budgets.mjs`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the command.
  - isswf-interview: not selected: acceptance is written.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract.
  - execution principles: not selected: no parallel ownership or retries.
  - verification principles: selected: refusals must happen before any model call.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: cheap fixtures exist.
  - isswf-e2e: not selected: internal tool change.
  - isswf-security: selected: the factory-root refusal is a trust boundary.
  - isswf-performance: not selected: no budget.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: handoff prompt lines.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 255f8160e3a6d9dc48d74dcd442db2de1dbe0dba
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.
- Note: I0105 J001 also changes `tools/isswf-dispatch*.mjs` (a `run.json` record); the conflict is resolved when the second initiative reaches main.

## Dependencies and ownership

- Dependencies: J002 (integrated).
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0104/jobs/J020/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` high, set on the job branch for the operator's worker trial.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
