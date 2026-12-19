# Job brief

## Identity and authorization

- Job ID and brief revision: I0113 J003, r1
- Source issue or request: `.factory/initiatives/I0113/plan.md`, J003; retrospective `.factory/retrospectives/2026-12-19-i0108.md`, proposal P-C.
- Trusted authorization reference: the operator started I0113 on 2026-12-19 in conversation ("Ok", then "No, empieza I0113"), recorded in the I0113 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0113-j003-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: merge into `initiative/I0113` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0113-J003-r1
- Memory and index: Engram project `isswf`. Codegraph available: yes. It indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`. No skill is selected.

## Objective

- Observable outcome: `node tools/isswf-verify.mjs --tier job` fails in the job that adds a `tests/*.mjs` file that neither `tools/check-quality.mjs` nor a CI workflow runs, instead of only at the initiative close.
- Why this work is needed: in I0108, J013 and J018 added tests that no check ran. Only the full check at the close found them, which cost a later fix.
- Objective (plan): A new test file that is not registered fails the job tier, not only the full check at the close.
- Size: S, one verification row.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - The registration check exists: `unrunTests` in `tooling/quality/unrun-tests.mjs`. Today only `tools/check-quality.mjs` (line 96) runs it against this repository, at the `initiative` cost.
  - Add a way to run it on its own that exits non-zero and names the unregistered files. Either give `tooling/quality/unrun-tests.mjs` a command-line entry, or add a small script, for example `tools/check-unrun-tests.mjs`. State the choice in the attempt record.
  - Add a `.factory/verification.json` row of cost `job` that runs it on Linux and Windows.
    - Its `covers` must include at least `tests/`, `tools/check-quality.mjs`, `.github/workflows/` and the check's own files.
    - Keep the file valid for `tools/isswf-verify.mjs` (lines 80 to 115) and keep `derivedFrom` hashes right if a hashed file changes.
  - Keep the existing guards passing:
    - `tests/verification-covers.mjs`.
    - `tests/verification-ci-coverage.mjs`. Its `EXEMPT` table lists `unrun-tests` as `QUALITY_ONLY` (line 321). If the new row makes that entry wrong or unneeded, update it.
  - Test with an unregistered fixture test: a fixture project in which the job-tier check fails and names an unregistered `tests/*.mjs`, and passes once it is registered or exempt. Extend `tests/unrun-tests.mjs`, or add a test that is itself registered in `tools/check-quality.mjs`, its budgets and, if needed, the manifest.
  - Docs: if `docs/en/development.md` or `docs/en/operations.md` names which checks run at the job tier, or says that unregistered tests are found only by the full check, update it and its Spanish mirror.
- Explicit exclusions:
  - No change to the rule that decides what counts as registered (`unrunTests` matching), nor to the `EXEMPT` reasons in `tooling/quality/unrun-tests.mjs`.
  - No change to `tools/isswf-verify.mjs` tier logic.
  - Spawn budgets and manifest rows are already checked at the job tier, by the `test-budgets` and `verification-ci-coverage` rows. This job only adds the `check-quality` table registration to the job tier.
- Known limit to state, not to fix: `isswf-verify` runs the rows the base ref approved. The new row therefore protects the jobs based on a commit that already holds it, not this job.
- Acceptance criteria:
  1. With the new row in place, `node tools/isswf-verify.mjs --tier job` selects the new row for a change under `tests/`. The check fails when a `tests/*.mjs` is unregistered and names that file. Show this with a fixture test and the row's `covers`.
  2. The check passes on this repository at the candidate.
  3. `node tests/verification-covers.mjs .` and `node tests/verification-ci-coverage.mjs .` pass.
  4. `node tools/check-quality.mjs` passes on Linux, with no model calls.
- Impact map: at base 5af24fbd0fc64b43f6cf62b5c47865c8f54a5279.
  - Consumers of the change:
    - Every job-tier `isswf-verify` run whose change touches the row's `covers`. That includes worker jobs on Windows, so the check must work with `\` paths.
    - CI, through `tests/verification-ci-coverage.mjs`.
    - `tools/check-quality.mjs`, which keeps its own `unrunTests` call.
  - Existing guards and checks: `tests/unrun-tests.mjs`, `tests/verification-covers.mjs`, `tests/verification-ci-coverage.mjs`, `tools/check-test-budgets.mjs` and `tests/isswf-verify.mjs`.
  - Reusable helpers and contracts: `unrunTests(source, exempt)`; the row schema checked in `tools/isswf-verify.mjs` (lines 80 to 115).
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no lint gap in the touched files.
  - Tests: `tests/unrun-tests.mjs` covers `unrunTests`. This job adds the command-line and fixture case.
  - Build: no build step.
  - Dead code: Knip runs in CI. Keep new exports used.
  - Duplicated logic: call `unrunTests`; do not copy its matching.
- Reading map: the paths of the impact map, the retrospective P-C row, and Engram project `isswf`.
- Checks and expected evidence:
  - `node tests/unrun-tests.mjs .`, `node tests/verification-covers.mjs .`, `node tests/verification-ci-coverage.mjs .` and `node tools/check-test-budgets.mjs`.
  - The new check run directly on the worktree.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: at most a doc line.
  - isswf-interview: not selected: the proposal was accepted with a clear outcome.
  - researcher: not selected: the miss is counted in the retrospective.
  - planner: not selected: one row and one entry point.
  - design principles: not selected: the trigger does not apply.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the fixture must fail on a real unregistered test and pass once it is registered.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: not selected: the logic exists and is tested; the work is wiring.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: the check reads a few files.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: no review contract changes.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes. `.factory/verification.json` is a verification guard input, so the mechanical floor is at least medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5af24fbd0fc64b43f6cf62b5c47865c8f54a5279
- Referenced input paths: `.factory/initiatives/I0113/plan.md` and `.factory/retrospectives/2026-12-19-i0108.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. J001 and J002 are integrated in the base.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0113-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker writes the attempt record at `.factory/initiatives/I0113/jobs/J003/A001.md` before it ends its turn.
