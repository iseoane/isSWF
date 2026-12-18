# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J003, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J003 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j003` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J003-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: brief.md and the brief template require the impact map and quality inventory sections; the plan commit guard refuses a new S-or-larger brief without them, naming the missing section; XS briefs are exempt; quality stays a semantic judgment; en/es docs; focused tests.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): Every S-or-larger brief carries an impact map (consumers, existing guards, reusable helpers, tests) and the quality inventory, and the plan commit guard checks both sections are present
- Size: M, brief contract plus a guard check across both hosts.

## Scope and acceptance

- Included: `.agents/skills/isswf-coordinator/references/brief.md`, `.factory/templates/job-brief.md` (and any packaged template copy), `tools/isswf-plan-commit-guard-core.mjs` (`briefViolations`), `tools/isswf-brief-methodology-core.mjs` if the check belongs there, `tests/isswf-plan-commit-guard*.mjs`, en/es guides that describe the brief.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. brief.md and the brief template require the impact map and quality inventory sections; the plan commit guard refuses a new S-or-larger brief without them, naming the missing section; XS briefs are exempt; quality stays a semantic judgment; en/es docs; focused tests.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-plan-commit-guard-core.mjs:118` (`briefViolations`), `:220` (`checkPlanCommit`); `tools/isswf-brief-methodology-core.mjs`; `.agents/skills/isswf-coordinator/references/brief.md`; `.factory/templates/job-brief.md`.
- Checks and expected evidence: `node tests/isswf-plan-commit-guard.mjs .`, `node tests/isswf-plan-commit-guard-parity.mjs .`, `node tests/isswf-plan-commit-guard-records.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: brief.md, the template and en/es guides change.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: the brief contract gains two sections read by a guard.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: refusal and exemption cases need negative tests.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the guard rule is a cheap behavioral seam.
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
- Target codebase base (full Git SHA): d7c9af777102c279a5861ad455608d66e8c69b40 (head of PR #77, which carries this brief; `initiative/I0108` starts from it)
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j003`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J003/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
