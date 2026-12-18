# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J018, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J018 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j018` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J018-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: `isswf-status --next`, the initiatives pane and the director report a completed initiative whose `## Decisions` lacks one of the three closing.md retrospective lines; the plan commit guard refuses the commit that sets another initiative's first job `in-progress` while one is missing, naming it; I0104-I0107 get their lines as records-only commits; en/es docs; focused tests.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): A closed initiative without its retrospective decision line is reported as pending, and blocks starting another initiative's job until recorded
- Size: S, status reading plus one commit guard condition.

## Scope and acceptance

- Included: `tools/isswf-status.mjs` (`status`, `--next`), the shared plan reader it uses, the initiatives pane and director readers that show pending items, `tools/isswf-plan-commit-guard-core.mjs` (`checkPlanCommit`, the start of another initiative), their tests, the I0104-I0107 plans (records-only Decisions lines), en/es docs.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. `isswf-status --next`, the initiatives pane and the director report a completed initiative whose `## Decisions` lacks one of the three closing.md retrospective lines; the plan commit guard refuses the commit that sets another initiative's first job `in-progress` while one is missing, naming it; I0104-I0107 get their lines as records-only commits; en/es docs; focused tests.
- Reading map (lines at the target base; confirm them before editing): `.agents/skills/isswf-coordinator/references/closing.md:18-19` (the three retrospective lines); `tools/isswf-status.mjs:117` (`status`); `tools/isswf-plan-commit-guard-core.mjs:220` (`checkPlanCommit`). J029 edits the record selection of the same guard in parallel: keep the new condition in its own function.
- Checks and expected evidence: `node tests/isswf-status.mjs .`, `node tests/isswf-plan-commit-guard.mjs .`, `node tests/isswf-plan-commit-guard-parity.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es docs and closing.md describe the pending retrospective line.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: one reader of the three closing lines shared by status, pane and director.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: missing, present and each of the three line forms need cases.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: reading plan Decisions is a pure seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e916ef9a85a501751d76b29b17bda21f71a33fef
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j018`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J018/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
