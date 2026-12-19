# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J046, r3
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J046, and the Windows CI failure of draft pull request #80 (run 50469713230), within the operator's closing route of 2026-12-19 ("Correcto": CI green on Linux and Windows).
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j046-a003` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J046-r3
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; none.

## Objective

- Observable outcome: `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs` and `tests/isswf-worktree.mjs` give the same result on Windows as on Linux, without depending on what the runner has installed or on its PATH.
- Why this work is needed: on windows-latest, `tests/isswf-handoff.mjs` line 331 fails ("a caller the candidate lacks and a changed file are dropped": actual source `git-grep`, expected `codegraph`): the `findConsumers` call does not inject `platform`, so on Windows it resolves `codegraph` from the runner's real PATH, finds none and falls back to the Git search; on Linux no lookup happens. The later Windows steps (review preparation, worktree preparation) were skipped and are unproven.
- Objective (plan): The tests J046 added to the Windows CI job pass there (J046 round 3).
- Size: XS, test fixtures only.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tests/isswf-handoff.mjs` (lines 326-333): the `findConsumers` calls that do not test the Windows lookup inject the platform (for example `platform: 'linux'` in `common`, which the Windows cases already override), so they do not depend on the runner.
  - `tests/isswf-review-prepare.mjs` and `tests/isswf-worktree.mjs`: audit them for the same class of defect (a default `process.platform`, `process.env` or real PATH lookup, a POSIX-only path form, shell, permission or line-ending assumption) and fix each instance in the test the same way; state each audited instance in the attempt.
  - `tooling/quality/test-budgets.json` and `.factory/verification.json` if counts, covers or derivedFrom hashes change.
- Explicit exclusions: no change to the tools under test or to the CI workflow unless a test cannot be fixed otherwise (then stop and report); other I0108 jobs.
- Acceptance criteria:
  1. The `findConsumers` assertions near line 331 of `tests/isswf-handoff.mjs` hold whatever platform runs them; the Windows lookup cases still test the Windows lookup.
  2. Every platform-dependent instance found in the three tests is fixed or stated with why it holds on Windows.
  3. The three tests and `node tools/check-quality.mjs` pass on Linux; no model calls.
- Impact map (at base 8d513b5abe7a165aa853483a0116c9c45a3c9e48):
  - Consumers of the change: the `Package and host discovery` matrix job of `.github/workflows/quality.yml` and `node tools/check-quality.mjs`.
  - Existing guards and checks: the three tests themselves; keep every assertion they make.
  - Reusable helpers and contracts: the injected `platform`, `env` and path modules the tools already accept.
  - Tests: `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-worktree.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the edge cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: none expected.
- Reading map: the paths of the impact map; Engram project `isswf`.
- Checks and expected evidence: `node tests/isswf-handoff.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-worktree.mjs .`, `node tools/check-quality.mjs` (record its wall-clock time), `git diff --check <base> <candidate>`, and `node tools/isswf-verify.mjs --project <worktree> --tier job` with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: only code comments and a workflow change, no guidance text.
  - isswf-interview: not selected: the findings and their recommended fixes are recorded in the reviews; the operator asked to fix them.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: independent small fixes.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the Windows lookup cases stay as the platform-specific controls; a fixed test must still fail if the behavior it checks breaks.
  - isswf-debug: not selected: causes are known from the reviews.
  - isswf-tdd: not selected: test fixtures only, no behavior change; the failing case is the Windows CI run, which cannot run here.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the Codegraph working directory narrows an existing lookup; no trust boundary changes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 3; V001 (pass), V002 (pass).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 8d513b5abe7a165aa853483a0116c9c45a3c9e48
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the head of draft pull request #80.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j046-a003`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J046/A003.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
