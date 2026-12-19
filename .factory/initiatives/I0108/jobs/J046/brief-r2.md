# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J046, r2
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J046 and the Decision of 2026-12-19 on the unregistered tests (operator: "Revisión rápida").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j046-a002` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J046-r2
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; none.

## Objective

- Observable outcome: `node tools/check-quality.mjs` passes at the initiative tip: `tests/initiative-retrospective.mjs` and `tests/isswf-record-templates.mjs` are run by check-quality, have verification rows and a spawn budget.
- Why this work is needed: the full check before the I0108 pull request fails in `unrunTests`: J018 added `tests/initiative-retrospective.mjs` and J013 added `tests/isswf-record-templates.mjs` without registering them, so no check runs them.
- Objective (plan): Every I0108 test is run by a check (J046 round 2).
- Size: XS, registration only: one runner list, one budget, two verification rows.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/check-quality.mjs`: add both tests to the test table after `traceReadsResult` (near line 238).
  - `tooling/quality/test-budgets.json`: add `tests/initiative-retrospective.mjs` with its measured spawn count (48 measured by the coordinator); `tests/isswf-record-templates.mjs` already has 0.
  - `.factory/verification.json`: one row per test (linux and win32, cost job, timeout 120 s), whose covers are the files each test loads, as `tests/verification-covers.mjs` requires.
  - The coordinator prepared this change at the target base and ran the full check on it (exit 0, 110 s); its patch is at `/tmp/claude-1000/s/684789837682/scratchpad/j046-a002.patch`. Apply it or write the same change, then confirm it.
- Explicit exclusions: no change to the two tests, to the tools they exercise, to the CI workflow or to the guards; other I0108 jobs.
- Acceptance criteria:
  1. `node tests/unrun-tests.mjs .`, `node tests/verification-ci-coverage.mjs .`, `node tests/verification-covers.mjs .` and `node tests/check-test-budgets.mjs .` pass.
  2. Both tests pass and `node tools/check-quality.mjs` exits 0 at the candidate.
  3. No other path changes.
- Impact map (at base ec434088c9e80504bc992dbb09ae7b364840d836):
  - Consumers of the change: `tools/check-quality.mjs` and its guards `unrunTests`, `verification-ci-coverage`, `verification-covers` and the spawn budgets.
  - Existing guards and checks: the four guards above; keep them refusing what they refuse today.
  - Reusable helpers and contracts: the existing row shape of `.factory/verification.json`.
  - Tests: `tests/initiative-retrospective.mjs`, `tests/isswf-record-templates.mjs`, `tests/unrun-tests.mjs`, `tests/verification-ci-coverage.mjs`, `tests/verification-covers.mjs`, `tests/check-test-budgets.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the edge cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: none expected.
- Reading map: the paths of the impact map; Engram project `isswf`.
- Checks and expected evidence: `node tests/initiative-retrospective.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tests/unrun-tests.mjs .`, `node tests/verification-ci-coverage.mjs .`, `node tests/verification-covers.mjs .`, `node tests/check-test-budgets.mjs .`, `node tools/check-quality.mjs` (record its wall-clock time), `git diff --check <base> <candidate>`, and `node tools/isswf-verify.mjs --project <worktree> --tier job` with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: only code comments and a workflow change, no guidance text.
  - isswf-interview: not selected: the findings and their recommended fixes are recorded in the reviews; the operator asked to fix them.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: independent small fixes.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: registration only, no behavior change.
  - isswf-debug: not selected: causes are known from the reviews.
  - isswf-tdd: not selected: registration only, no behavior change, so no failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the Codegraph working directory narrows an existing lookup; no trust boundary changes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: none: registration data only.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 2; V001 (pass).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ec434088c9e80504bc992dbb09ae7b364840d836
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip with origin/main merged for the pull request.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j046-a002`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J046/A002.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
