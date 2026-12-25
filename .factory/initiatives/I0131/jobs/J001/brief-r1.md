# Job brief

## Identity and authorization

- Job ID and brief revision: I0131 J001, r1
- Source issue or request: `.factory/initiatives/I0131/plan.md`, J001, and proposal P1 of `.factory/retrospectives/2026-12-25-i0130.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0131-j001-a001` in its worktree only: no network or model calls.
- Operation ownership: the coordinator implements this job itself, because it is small, and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the check, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0131-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the job tier reports a budgeted test that starts too many processes when a row of the same run already counted it.
- Why this work is needed: in I0130, three job tiers of J001 ran `tests/run-usage.mjs` as a row and had its count, but the budget check ignored it because neither the test nor its budget had changed. The initiative tier reported the overrun later.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `tools/check-test-budgets.mjs:109-116` selects the scripts, `:136-151` reads the measurement of a row, `:193-201` uses it only for selected scripts, `:217-237` judges and prints. The comment at `:2-7` describes the selection.
  - `tooling/quality/test-budgets.mjs`, `evaluateScripts`: judges the count and the time together. Its other consumer is `tools/check-quality.mjs`, whose results must not change; `tests/check-budgets.mjs` tests it.
  - `.factory/verification.json`, row `test-budgets`: its `covers` name the test and budget files and not `tools/`, so a job that changes only a tool does not select the row.
  - Tests: `tests/check-test-budgets.mjs` (manifest assertions, a list of rows, and the real runner) and `tests/verification-ci-coverage.mjs`.
  - Texts that quote the behavior: `docs/en/development.md:65` and `:67`, and the same lines of `docs/es/development.md`.
- Included paths or behavior:
  - For every budgeted script at HEAD that was not selected and has a passed row with a readable count, the check judges the process count with the same budget and tolerance.
  - It does not judge the time of those scripts, and it starts none of them.
  - The output names them apart from the selected ones.
  - The `covers` of the row include `tools/`.
- Explicit exclusions: the budgets, the tolerance and the time limits do not change. A script that is not selected and has no usable row stays unmeasured. The rows run without the Git configuration that the check sets for its own runs, so a count can differ a little; the tolerance covers that.
- Other projects: no effect. The check, the budgets and the row belong to this repository, and an installed project declares its own rows. So `tests/isswf-foreign-projects.mjs` gains no case.

- Acceptance criteria:
  1. An unchanged script with an unedited budget and a row over that budget fails the check, which names the script and the budgets file.
  2. The same script with a row that took almost all its time limit fails nothing and gives no warning.
  3. The check starts no script for this, and without a list of rows it behaves as before.
  4. The row is selected for a change under `tools/` and not for a change under `docs/`.
  5. The guides in both languages agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/check-test-budgets.mjs .`
  - `node tests/check-budgets.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: `tests/check-test-budgets.mjs` gains cases.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the count rule stays in `evaluateScripts` only.
- Selected methods and required evidence:
  - isswf-tdd: a failing test commit before the code, with the observed failure.
  - isswf-writing: the guide says which scripts are judged and by what.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the operator accepted the proposal (Decisions 2026-12-25).
  - researcher: not selected: the retrospective has the evidence.
  - planner: not selected: one small job.
  - design principles: not selected: no contract between modules changes beyond one optional field.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: the check must fail for the count and not for the time.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the check has a cheap test with a list of rows.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no extra script runs.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 3. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a run that now fails without a real overrun, and for an overrun with a counted row that still passes.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bbda5b139628ec4fd4a07c88643fa9cc26f2ab7d
- Referenced input paths: `.factory/initiatives/I0131/plan.md`, `.factory/retrospectives/2026-12-25-i0130.md`
- Grounding or prior evidence: the retrospective, proposal P1.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0131-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0131-j001-a001`, integrated into `initiative/I0131`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
