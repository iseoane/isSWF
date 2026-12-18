# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J035, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J035 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j035` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J035-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: `isswf dispatch` with a task holding one valid `Override:` line launches acpx with that model and effort on Claude and Pi, and records them in `run.json`; without the line it keeps the selection entry; a malformed or repeated line keeps its refusal; `isswf-review-prepare prepare` accepts `--selection <absolute file>` (or reads the task's Override line) so the review record states the model and effort the reviewer actually runs with, and the printed `dispatch` command carries the same choice; tests cover both hosts' argv; en/es docs match. Found 2026-12-18: an Override task was refused `refused-selection` because the call still carried the selection's `sonnet`; the trial used `--selection` instead.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): A per-call model and effort choice (the `Override:` line or a `--selection` file) reaches both the launch and the review record, so the override the guard demands is the one the call carries and the record states the model that ran
- Size: S, dispatch selection fix.

## Scope and acceptance

- Included: `tools/isswf-dispatch-guard-core.mjs` (`overrideOf`, `checkSelection`), `tools/isswf-dispatch-core.mjs` (selection entry and acpx `--model`/effort argv), `tools/isswf-dispatch.mjs`, `tools/isswf-review-prepare.mjs` and `tools/isswf-handoff.mjs` (reviewer model in the handoff and record), their tests, en/es operations guide.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. `isswf dispatch` with a task holding one valid `Override:` line launches acpx with that model and effort on Claude and Pi, and records them in `run.json`; without the line it keeps the selection entry; a malformed or repeated line keeps its refusal; `isswf-review-prepare prepare` accepts `--selection <absolute file>` (or reads the task's Override line) so the review record states the model and effort the reviewer actually runs with, and the printed `dispatch` command carries the same choice; tests cover both hosts' argv; en/es docs match. Found 2026-12-18: an Override task was refused `refused-selection` because the call still carried the selection's `sonnet`; the trial used `--selection` instead.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-dispatch-guard-core.mjs:26` (`OVERRIDE_LINE`), `:69` (`overrideOf`), `:96-106` (`checkSelection`); `tools/isswf-dispatch-core.mjs:831` (selection entry) and `:902` (acpx argv with `entry.model`); `tools/isswf-dispatch.mjs:12` (`--selection` flag); `tools/isswf-handoff.mjs:49` (reviewer model from the selection).
- Checks and expected evidence: `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-handoff.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es operations describe the per-call model choice.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: one source of the per-call model shared by the guard, the launch and the review record.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: override, no override, malformed and repeated cases on both hosts.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: argv building and guard parsing are pure seams.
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
- Target codebase base (full Git SHA): 5794a63cd93b2706d0f85a089fc9ef824c234352
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j035`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J035/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
