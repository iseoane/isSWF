# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J015, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J015 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j015` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J015-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf-review-prepare` computes mechanical merge-risk floors from the candidate diff and the recorded checks, states them in the handoff and the reviewer task, and keeps them in the review record; record-check refuses a review whose `Overall level:` (or a floored dimension grade) is below the floor the record states; en/es docs; focused tests.
- Why this work is needed: J014 added the reviewer's Merge risk section with a rubric the reviewer may raise but never lower; the workflow review (plan Decisions, 2026-12-18, merge risk chain J013-J017) needs facts the tools already know to set a minimum the reviewer cannot score below, so J016 can later take the level from the record.
- Objective (plan): The review handoff states the mechanical risk floors, so the reviewer cannot score below them
- Size: S, facts in the review handoff.

## Scope and acceptance

- Included: a floor computation (a small core, for example in `tools/isswf-handoff.mjs` or a new `tools/isswf-risk-floor-core.mjs`, reusing `matchPersonPaths`/`personGlobs` from `tools/isswf-person-paths-core.mjs` and `gateTamperFlags` from `tools/isswf-gate-tamper-core.mjs`); `tools/isswf-handoff.mjs` (`reviewHandoff`) and `tools/isswf-review-prepare.mjs` so the handoff JSON, the reviewer task and the prepared record carry the floors; `recordReview` in `tools/isswf-review-prepare.mjs` so the recorded report keeps the coordinator-written floor line from the prepared record instead of losing it when the report replaces the skeleton (and refuses, or reports, a report below the floor); `tools/isswf-record-check-core.mjs` (next to J014's `mergeRiskViolations`) for the refusal; `.factory/templates/review.md` and `.agents/roles/references/review.md` if the floor line needs a place and one sentence; `.agents/skills/isswf-pr/references/risk-assessment.md` one sentence that floors exist (no second rubric); `docs/en/operations.md` and `docs/es/operations.md`; `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Floors (from the plan acceptance; paths and recorded facts only, no model judgment):
  - a changed path matching the `REVIEW.md` "Always needs a person" globs makes the overall level at least high;
  - a guard, check, authority, persisted-key or state-directory change makes Rollback cost at least medium: reuse J027's gate-tamper flags for check and guard tools and hooks, and add a short declared list in the core for the authority, persisted-key and state-directory code the flags do not cover (state the list and its reason; initiative records under `.factory/initiatives/` or `.isswf/initiatives/` alone do not count);
  - a candidate without a job-tier verification stamp, or a brief-named check without a result in the handoff checks block, makes Verification poor (grade 3);
  - no floor applies when none of these hold, and the floor line says so.
- Explicit exclusions: other I0108 jobs (the integration gate taking the level from the record is J016); no change to the rubric weights or thresholds of J014; existing review records are not rewritten, and a record without a floor line (written before this job) is not refused for missing one; no change to persisted keys or record names; no new reviewer dispatch behavior beyond the task text.
- Acceptance criteria:
  1. The handoff JSON and the reviewer task state each floor that applies with its reason (the matching path and glob, the flag, the missing stamp or the check without a result), or that none applies.
  2. The prepared review record carries one coordinator-written floor line in `## Merge risk` (format chosen and stated once in the template), and `recordReview` keeps it in the recorded report.
  3. record-check refuses, with a distinct code naming the field, a review whose `Overall level:` is below its stated overall floor, or whose floored dimension grade is below its floor; a review at or above the floor passes; a record with no floor line is not refused for it.
  4. Focused tests cover each floor source (a person-only path in POSIX and Windows form, a guard/check path, a declared authority or state-directory path, a missing stamp, a brief check without a result), the no-floor case, the refusal and the pass, and the floor line surviving `recordReview`, without model calls.
  5. en/es docs describe the floors and the refusal with the same meaning.
- Impact map (at base b60ca04a258b486598e560836829c227ad06f364):
  - Consumers of the change: `tools/isswf-review-prepare.mjs` (`prepare` around lines 32-92, `recordReview` from about line 100, `reviewTask` about line 297, `namedChecks` about line 175); `tools/isswf-handoff.mjs` `reviewHandoff` (line 66); `tools/isswf-record-new.mjs` `createRecord` (line 125); later J016 (not in this job).
  - Existing guards and checks: `mergeRiskViolations` (`tools/isswf-record-check-core.mjs` about line 299), `isUnfilledReview` (about line 218), `stampViolations` and the stamp store lookup (about lines 372-385), `gateTamperFlags` (`tools/isswf-gate-tamper-core.mjs` line 40), `matchPersonPaths` (`tools/isswf-person-paths-core.mjs` line 45).
  - Reusable helpers and contracts: `reviewLines`, `TEMPLATE_RULES` in the record-check core; `passedJobTierShas`; the handoff checks block written by `namedChecks`.
  - Tests: `tests/isswf-review-prepare.mjs`, `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`, `tests/isswf-handoff.mjs`, `tests/isswf-gate-tamper.mjs`, `tests/isswf-person-paths.mjs`, `tests/coordinator-split.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: J014's tests cover the level reader; missing: the floor computation and the floor refusal (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse the person-path matcher and the gate-tamper flags; do not copy their rules.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; J014's brief `.factory/initiatives/I0108/jobs/J014/brief-r1.md` and its rubric in `risk-assessment.md`; J027's brief for the flag rules; Engram project `isswf`, search "merge risk floor".
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/coordinator-split.mjs .`, the new test if one is added (name its exact command in the attempt record), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: one sentence each in existing sections.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: the floor sources and their consumers are listed above.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: each floor source and the refusal need negative controls.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each floor and the refusal have a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the floor only raises a minimum in a review record; J016 owns the gate change.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: the handoff contract gains a field; its generation steps are unchanged.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b60ca04a258b486598e560836829c227ad06f364
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J013 and J014 (integrated); base is the initiative tip after J014.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j015`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J015/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
