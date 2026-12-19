# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J016, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J016 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Tienes todos aprobados", the separate approval for J013, J016 and J041; J016 adds an integration refusal), and ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j016` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (Opus medium, size M, through the task's Override line) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J016-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf-integrate` reads the merge-risk level from the job's last review record and applies a `- Merge risk gate: off|observe|enforce` mode from the project setup (missing means observe): observe reports the level and integrates as today; enforce refuses a job whose level is not low unless the plan's `## Decisions` records the operator's decision for that job; the level lands in the job's plan evidence; en/es operations docs; focused tests with Linux and Windows paths.
- Why this work is needed: J014 made the reviewer record a Merge risk level and J015 made it floor-bound; the workflow review (plan Decisions, 2026-12-18, merge risk chain J013-J017) moves the merge decision from the coordinator's judgment to that recorded level, observing first so J017 can measure it before anyone switches to enforce.
- Objective (plan): `isswf-integrate` takes the merge risk from the job's last review record instead of the coordinator's judgment, observing first
- Size: M, integration gate change with an observe mode.

## Scope and acceptance

- Included: `tools/isswf-integrate.mjs` (`integrate` from about line 283 and `close` from about line 458; both job integration paths) and a small core for the mode, the level and the decision match (reuse `MODE_LINE`-style reading from `tools/isswf-integration-gate-core.mjs`, `aggregateVerdictOf`/the J014 `Overall level:` reader in `tools/isswf-record-check-core.mjs`, `decisionEntries` from `tools/isswf-plan-core.mjs`, `appendEvidence` from `tools/isswf-plan-edit-core.mjs`); `docs/en/operations.md` and `docs/es/operations.md` (setup line, modes, refusal and how the operator records a decision); `.factory/templates/` project-setup template if setup lines are listed there; the coordinator skill only if it states how the integrate step decides merge risk (one sentence); `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Rules (mechanical; no model judgment):
  - the mode line is read from the selected state's `project-setup.md` the same way the integration-gate mode is read (same source and fallback); an unknown value is refused as invalid setup, not treated as off;
  - the job's last review record is the highest `V` record of the job on the base the gate already reads records from; its level is the `Overall level:` value of `## Merge risk`; a record without a level (written before J014) or no review record reads as level `none`;
  - observe: integration proceeds as today and the result and the evidence line state the level (or `none`) and the record ID;
  - enforce: a level other than `low` (including `none`) refuses with a distinct code naming the level and record, unless a `## Decisions` entry names the job ID and contains `merge risk` (case-insensitive), the operator's decision; the refusal says what entry would admit it;
  - off: no reading, no report, integration as today;
  - the evidence appended to the job's plan section carries `merge risk: <level> (<record>)` in observe and enforce.
- Explicit exclusions: `integrateInitiative` (the initiative pull request to main) is unchanged; no change to this repository's `.factory/project-setup.md` (it stays without the line, so observe; switching to enforce is the operator's later decision informed by J017); no change to review records, the rubric, the floors or record-check; no change to persisted keys or record names.
- Acceptance criteria:
  1. A shared function reads the mode (`off`, `observe`, `enforce`, missing means `observe`, anything else refused) and a function returns the level and record ID of the job's last review.
  2. In observe, `integrate` and `close` integrate exactly as before and report the level; tests show a high-level job integrating in observe.
  3. In enforce, a `medium`, `high` or `none` level refuses with a distinct code; a `low` level passes; a non-low level with a `## Decisions` entry naming the job and `merge risk` passes and the result names the entry.
  4. The plan evidence line carries the level and record ID in observe and enforce, and nothing in off.
  5. Focused tests cover each mode, each level, the decision entry, a record without a level, no review record, and Windows-form project paths, without model calls or network.
  6. en/es docs describe the setup line, the modes, the refusal and the decision entry with the same meaning.
- Impact map (at base a502e6e6f2778dfea87f042e763abf9708d6250f):
  - Consumers of the change: `tools/isswf-integrate.mjs` `integrate` (line 283), `close` (line 458), `jobState` (line 202); the coordinator's integrate step; J017 (not in this job).
  - Existing guards and checks: the integration gate (`tools/isswf-integration-gate-core.mjs`, `MODE_LINE` line 9, the mode reader near line 494), `unnamedTamper` (integrate line 134), the light-evidence check (`lightMissing` line 190).
  - Reusable helpers and contracts: `decisionEntries` (`tools/isswf-plan-core.mjs` line 106), `appendEvidence` and `setField` (`tools/isswf-plan-edit-core.mjs`), the `Overall level:` reader added by J014 and `reviewLines` in `tools/isswf-record-check-core.mjs`.
  - Tests: `tests/isswf-integrate.mjs`, `tests/isswf-integration-gate.mjs`, `tests/coordinator-split.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: integrate and gate tests cover today's paths; missing: the merge-risk mode, level and decision (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse the mode, level and decision readers listed; do not copy their rules.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; J014 and J015 briefs; `docs/en/operations.md` where the integration gate mode is described; Engram project `isswf`, search "integration gate mode".
- Checks and expected evidence: `node tests/isswf-integrate.mjs .`, `node tests/isswf-integration-gate.mjs .`, `node tests/coordinator-split.mjs .`, the new test if one is added (name its exact command in the attempt record), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: one paragraph in an existing docs section.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one gate step in two known callers.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: each mode and level need negative controls, and observe must be shown unchanged.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each mode, level and the decision entry have a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the change only adds a refusal behind an opt-in mode and reads no grant; the review checks that observe and off leave integration unchanged.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a502e6e6f2778dfea87f042e763abf9708d6250f
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J015 (integrated); base is the initiative tip after J015.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j016`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J016/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: `opus` medium (size M), through the task's `Override: model=opus effort=medium` line.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
