# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J046, r5
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J046, the third CI run of draft pull request #80 (run 50476109565), and the operator's extension of J046 by a fifth round on 2026-12-19 ("Ronda 5: subir a 30 min").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j046-a005` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J046-r5
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; none.

## Objective

- Observable outcome: the `Package and host discovery` matrix job of `.github/workflows/quality.yml` has room for the three tests J046 added: its `timeout-minutes` is 30.
- Why this work is needed: in run 50476109565 every test that ran passed on windows-latest, but the job reached its `timeout-minutes: 15` and was cancelled as `tests/isswf-worktree.mjs` started. The last green Windows job on main took about 8.5 minutes; J046 added about 4 minutes (review preparation alone 189 s), and that runner was slow (the acpx step 266 s).
- Objective (plan): The Windows CI job has the time to run the tests J046 added (J046 round 5).
- Size: XS, one workflow line.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `.github/workflows/quality.yml` line 140: `timeout-minutes: 15` of the `Package and host discovery` job becomes `timeout-minutes: 30`. No other job changes.
  - `.factory/verification.json` if a derivedFrom hash of the workflow changes, and any check that reads the workflow.
- Explicit exclusions: no change to the steps, the matrix, other jobs, tests or tools; other I0108 jobs.
- Acceptance criteria:
  1. The `Package and host discovery` job has `timeout-minutes: 30`; no other line of the workflow changes apart from what a check requires.
  2. `node tests/verification-ci-coverage.mjs .` and `node tools/check-quality.mjs` pass on Linux; no model calls.
- Impact map (at base f17d2f4a33bf40a2e7eebb81eeb706c8a0d0ffc7):
  - Consumers of the change: the Quality workflow on pull requests and the checks that read it (`tests/verification-ci-coverage.mjs`, `.factory/verification.json` derivedFrom hashes).
  - Existing guards and checks: `tests/verification-ci-coverage.mjs` and the derivedFrom check of `node tools/isswf-verify.mjs`; keep them passing.
  - Reusable helpers and contracts: none.
  - Tests: `tests/verification-ci-coverage.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the edge cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: none expected.
- Reading map: the paths of the impact map; Engram project `isswf`.
- Checks and expected evidence: `node tests/verification-ci-coverage.mjs .`, `node tools/check-quality.mjs` (record its wall-clock time), `git diff --check <base> <candidate>`, and `node tools/isswf-verify.mjs --project <worktree> --tier job` with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: only code comments and a workflow change, no guidance text.
  - isswf-interview: not selected: the findings and their recommended fixes are recorded in the reviews; the operator asked to fix them.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: independent small fixes.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: a timeout value, no behavior to control.
  - isswf-debug: not selected: causes are known from the reviews.
  - isswf-tdd: not selected: a workflow timeout, no behavior change.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the Codegraph working directory narrows an existing lookup; no trust boundary changes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: none: one configuration value.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 5 (fourth and fifth rounds added by the operator); V001, V002, V003, V004 (all pass).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f17d2f4a33bf40a2e7eebb81eeb706c8a0d0ffc7
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the head of draft pull request #80.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j046-a005`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J046/A005.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, five review rounds (the fourth and fifth added by the operator on 2026-12-19), four correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
