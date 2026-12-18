# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J007, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J007 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j007` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J007-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: The coordinator skill's optional methodology trigger table has a planner row with its trigger (several jobs, shared contracts or state, or an M-or-larger job across modules), so every new brief's `Methodology considered` decides on the planner; the planning and dispatch references no longer assume the coordinator plans alone; the brief reference says the impact map may come from a planner or researcher; en/es docs; the methodology guard test covers the new row.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found the planner almost never selected and existing code often missed; J003 added the impact map but left who may produce it to the coordinator alone.
- Objective (plan): The planner gets a trigger in the coordinator's trigger table and may deliver the impact map
- Size: S, methodology text and trigger table.

## Scope and acceptance

- Included: `.agents/skills/isswf-coordinator/SKILL.md` (one new table row, linked to `../../roles/planner.md`, placed after the researcher row), `.agents/skills/isswf-coordinator/references/planning.md`, `.agents/skills/isswf-coordinator/references/dispatch.md`, `.agents/skills/isswf-coordinator/references/brief.md`, `.agents/roles/planner.md` only if it must say it may deliver the impact map, `.factory/templates/job-brief.md` if its Impact map guidance must name who produces it, `tests/isswf-plan-commit-guard.mjs` (the expected resource list and any test brief that lists every resource), the en/es docs that list the trigger table resources, `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs; committed briefs are not rewritten (the guard checks only briefs a commit adds or changes); persisted keys and record names stay unchanged; no new dispatch tooling; no change to grants or authority; the planner stays optional (the table records a decision, it is not a mandatory stage).
- Acceptance criteria:
  1. `triggerResources` on the candidate skill returns the current resources with `planner` added in table order, on LF and CRLF text; the test's expected list includes it.
  2. A new brief that omits a `planner` entry is refused by the plan commit guard like any other missing resource; one that decides on it passes.
  3. `planning.md` and `dispatch.md` describe planning by the coordinator or a planner, chosen through the trigger table, with no statement that the coordinator plans alone.
  4. `brief.md` (and the template if it names a producer) says the impact map may come from a planner or researcher, which the coordinator checks before the brief.
  5. en/es docs that enumerate the table or its resources are updated together; `node tooling/quality/check-docs.mjs` passes.
- Impact map (at base bdaddb825cd143b443e6b3cb682f2226c2226dcb):
  - Consumers of the table: `tools/isswf-brief-methodology-core.mjs:11-14` (`triggerRows`, `triggerResources`, first-link text of each row), `tools/isswf-plan-commit-guard-core.mjs:165` (`briefViolations` reads the skill from the factory root), `.agents/roles/planner.md:17`, `.agents/roles/worker.md:28`, `.agents/roles/references/review.md:15`, `.agents/skills/isswf-coordinator/references/brief.md:29`, `docs/en/operations.md:150` and `docs/es/operations.md:150`.
  - Existing guards and checks: the plan commit guard brief check (`tools/isswf-plan-commit-guard-core.mjs:158-170`), `tests/coordinator-split.mjs:125` (the section heading must stay), `tooling/quality/check-docs.mjs` (links and en/es structure).
  - Reusable helpers and contracts: the row format `| [name](path) | trigger |`, where the guard keys a resource by its first link text.
  - Tests: `tests/isswf-plan-commit-guard.mjs:134-140` (expected resource list, LF and CRLF), `tests/coordinator-split.mjs`.
  - Text to change: `.agents/skills/isswf-coordinator/SKILL.md:81-99` (table), `references/planning.md:7,27`, `references/dispatch.md:29,43`, `references/brief.md:22`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; the change is mostly Markdown, with at most a test list edit.
  - Tests: covered by `tests/isswf-plan-commit-guard.mjs` (table parse and refusal) and `tests/coordinator-split.mjs` (skill structure); missing: none beyond criterion 1 and 2.
  - Build: no build step.
  - Dead code: Knip in CI; no code is removed.
  - Duplicated logic: the table is the single list of resources; keep it so (no second list in docs beyond what already enumerates it).
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "planner trigger table impact map".
- Checks and expected evidence: `node tests/isswf-plan-commit-guard.mjs .`, `node tests/coordinator-split.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the change revises agent instructions in the coordinator skill and its references.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: trigger does not apply.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: criterion 1 and 2 have a cheap failing test first (the expected resource list).
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bdaddb825cd143b443e6b3cb682f2226c2226dcb
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003 (integrated); base is the initiative tip after J002.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j007`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J007/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
