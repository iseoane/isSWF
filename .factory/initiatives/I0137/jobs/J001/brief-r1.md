# Job brief

## Identity and authorization

- Job ID and brief revision: I0137 J001, r1
- Source issue or request: https://github.com/iseoane/isSWF/issues/129 and `.factory/initiatives/I0137/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-27, which start I0137.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0137-j001-a001` in its worktree.
- Operation ownership: coordinator inline, because the coordinator already read the runner and its consumers for the triage and the change is one function in one tool; it also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0137-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: when the output of `isswf-verify --tier <tier>` is lost, the failing check and the name of the failing test can still be read from a file in the Git directory of the checkout.
- Why this work is needed: the report exists only on standard output. In the case of the issue it was lost, the next run passed, and the attempt could not tell a flaky test from a real regression.
- Size: S.
- Indicative time: unknown; no source was read for it.

## Scope and acceptance

- Impact map:
  - `tools/isswf-verify.mjs:900`: `verify` returns the report; `:921`: `cliResult` prints it and derives the exit code from `FAILURES` (`:907`). Nothing writes it to a file.
  - `tools/isswf-verify.mjs:631`: `writeStamp` writes in the common Git directory (`:649`), which every worktree shares. The new files do not go there.
  - `tools/isswf-integration-gate-core.mjs:30`: the gate reads only `isswf/verification-stamps`, so the new directory gives no pass to anything.
  - `tools/isswf-integrate.mjs:821`: `runJobTier` runs the command and parses its standard output, which does not change.
  - `docs/en/verification.md:15` and `docs/es/verification.md:15`: "writes no result file of its own" becomes false; `:28`: "it writes only the close record ... and the verification stamp" too, in both guides.
  - Tests: `tests/isswf-verify.mjs`, `tests/isswf-verify-stale.mjs`, `tests/isswf-verify-records.mjs`, `tests/isswf-foreign-projects.mjs:493` and the spawn budgets in `tooling/quality/test-budgets.json`.
- Included paths or behavior: `tools/isswf-verify.mjs`, the tests above, both verification guides, `tooling/quality/stale-statements.json`, the budgets if a count changes, and `CHANGELOG.md`.
- Explicit exclusions: no change of the printed report, the exit codes, the stamp or the gate; no report for a run that is interrupted before it ends; no history of reports; no report for `--only`, `--stale` or `--table`.
- Other projects: the files are in the Git directory, so the language, CI and layout of the project do not matter. `tests/isswf-foreign-projects.mjs` already runs the tier in projects of other kinds and gains the check there.

- Acceptance criteria:
  1. A run with `--tier job` or `--tier initiative` that ran its checks, without `--only`, writes the same JSON that it prints to `<git directory of the checkout>/isswf/tier-reports/`, also with `--no-stamp`, a failed check or a withheld stamp.
  2. A run with a check that ended `failed`, `timeout`, `refused` or `unavailable` writes `<tier>-failed.json`; any other run writes `<tier>.json`. A later run without failures leaves `<tier>-failed.json` as it was.
  3. A linked worktree keeps its reports apart from those of the primary checkout.
  4. A run with a failed check names the file on standard error.
  5. When the file cannot be written, the run warns on standard error and its printed report and exit code stay the same.
  6. The guide says in English and Spanish where the reports are, which run replaces each one, and that an interrupted run leaves none.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-verify.mjs .`
  - `node tests/isswf-verify-stale.mjs .`
  - `node tests/isswf-verify-records.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 to 5 have tests in `tests/isswf-verify.mjs`; the foreign projects cover criterion 1 in other layouts.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the stamp and the report write JSON to different directories for different readers; no helper is shared today.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing test before the change in the runner.
  - isswf-writing: the guide says what a reader does to find a lost report.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the operator accepted the triage and its design (Decisions 2026-12-27).
  - researcher: not selected: the runner and its consumers are read.
  - planner: not selected: one small job.
  - design principles: not selected: no shared contract or module boundary changes.
  - execution principles: not selected: each checkout has its own files, and the last run wins.
  - verification principles: not selected: the tests of the runner cover the acceptance.
  - isswf-debug: not selected: the cause is known, the report is only printed.
  - isswf-tdd: selected: the runner has a cheap test at its command line.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the file holds what the run prints and stays in the local Git directory.
  - isswf-performance: not selected: one small write for each run.
  - isswf-observability: not selected: it keeps an existing report and adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: tests cover criteria 1 to 5, and the meaning of the guides in two languages needs judgment.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 75e4423069639dc0b2f4876260edd06a3d69fd6a
- Referenced input paths: `.factory/initiatives/I0137/plan.md`
- Grounding or prior evidence: issue #129.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0137-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: the failing test, then the change with its guide, then the attempt record.
- Delivery destination: `origin`, branch `i0137-j001-a001`, integrated into `initiative/I0137`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-27.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
