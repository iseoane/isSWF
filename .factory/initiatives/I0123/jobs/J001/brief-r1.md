# Job brief

## Identity and authorization

- Job ID and brief revision: I0123 J001, r1
- Source issue or request: `.factory/initiatives/I0123/plan.md`, J001; proposal P1 of `.factory/retrospectives/2026-12-22-i0122-i0111.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole initiative.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0123-j001-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0123`.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0123-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (query it with `projectPath` `/home/iseoane/Work/isSWF`).

## Objective

- Observable outcome: the scenarios of `tests/isswf-review-prepare.mjs` run as two scripts, each well inside its time limit, with nothing left out.
- Why this work is needed: the script takes about 36 s alone and 41 s to 50 s under load, against a limit of 80 % of 60 s. The same green code failed on this budget in I0120, I0122 and the I0111 close, and each failure cost a full rerun.
- Size: S, one test file split in two and its registrations.

## Scope and acceptance

- Impact map: read at the target base.
  - The script: `tests/isswf-review-prepare.mjs` (2396 lines). Shared helpers at lines 10-103, shared fixture and `prepare` helpers at 105-230, one `try`/`finally` around every scenario, which share one fixture project and its state. The replay and dependency scenarios start near 1344 and the `record` scenarios near 1927.
  - Existing splits to follow: `tests/isswf-plan-commit-guard.mjs` with `tests/support/plan-commit-guard-fixture.mjs`, and `tests/isswf-record-new.mjs` with `tests/support/record-new-fixture.mjs`.
  - Registrations: `tools/check-quality.mjs:263` (task) and `tools/check-quality.mjs:416` (reported key); `.factory/verification.json:940` (check `isswf-review-prepare`, its `covers`, and the `derivedFrom` hashes at 3-12); `tooling/quality/test-budgets.json:93`; `.github/workflows/quality.yml:198`.
  - Guards on the registrations: `tests/check-budgets.mjs`, `tests/check-identities.mjs`, `tests/fixture-repositories.mjs`, `tests/isswf-verify-stale.mjs`, `tools/check-test-budgets.mjs`.
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap.
  - Tests: the subject of the job.
  - Build: none; test files are not packaged.
  - Dead code: Knip in the job tier; the fixture exports only what a script imports.
  - Duplicated logic: helpers that both scripts need live once, in a support module.
- Included paths or behavior:
  1. Split the scenarios into `tests/isswf-review-prepare.mjs` and one new script named for what it covers, for example `tests/isswf-review-prepare-replay.mjs`. Choose the cut by measured time, so that the two take about the same, and by subject, so that each script has a clear topic.
  2. Move the helpers and fixture both need to `tests/support/review-prepare-fixture.mjs`. A scenario that relied on state an earlier one left gets that state explicitly.
  3. Register the new script everywhere the current one is registered, with the same timeout and platforms, and refresh the manifest's `covers` and hashes.
  4. Set each script's spawn budget to its measured count. Their sum may exceed 7166 only by what the shared setup starts twice; state both counts and that number.
- Explicit exclusions: changes to anything under `tools/` except the registration in `tools/check-quality.mjs`; raising a timeout or the 80 % share; removing, weakening or merging scenarios; rewriting scenarios that only need to move.
- Acceptance criteria:
  1. Every scenario and assertion of the base file is in exactly one of the two scripts. The attempt shows it with a comparison of the assertion statements of the base file against those of the two scripts and the fixture, and explains each difference.
  2. Both scripts pass alone and in the job tier, on Linux locally and on Windows in CI.
  3. Each script takes at most 60 % of its limit (36 s) in the job tier or the full check; report the times of the base script and of both new ones, measured alone on the same machine.
  4. Both scripts are registered in the four places above and the manifest is not stale.
  5. Neither script depends on the other or on their order, and each removes its temporary directory.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `node tests/check-budgets.mjs .`
  - `node tests/fixture-repositories.mjs .`
  - `node tools/check-test-budgets.mjs`
  - `git diff --check`
  - The worker also runs the job tier on its final commit, outside this list, and records its exit code and wall-clock time. Use the new script's name above unless the measured cut makes it false; then say so.
- Selected methods and required evidence: none; the comparison in criterion 1 is the evidence. No honest RED exists, because no behavior changes.
- Methodology considered:
  - isswf-writing: not selected: no documentation changes.
  - isswf-interview: not selected: the specification has no gaps; the operator accepted the proposal (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: not selected: no contract or module boundary of the product changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: the assertion comparison and the existing checks cover the risk.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: not selected: a move of existing tests has no honest failing test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: the split needs only the before and after times that the acceptance names.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the fixture module and the moved scenarios.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review judges whether a scenario or assertion was lost or weakened in the move; the scripts themselves cover the rest.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3ff3a7ec84d6370148ce53bf980a0b72f07b65ab
- Referenced input paths: `.factory/initiatives/I0123/plan.md`, `.factory/retrospectives/2026-12-22-i0122-i0111.md`, `tests/isswf-review-prepare.mjs`, `tests/support/plan-commit-guard-fixture.mjs`, `tests/support/record-new-fixture.mjs`, `tools/check-quality.mjs`, `tools/isswf-review-prepare.mjs`, `tooling/quality/test-budgets.json`, `tooling/quality/test-budgets.mjs`, `.factory/verification.json`, `.github/workflows/quality.yml`.
- Grounding or prior evidence: the lines in the impact map; the times are in finding F6 of the retrospective.
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed locally; CI runs both scripts there.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0123-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0123/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0123-j001-a001`, integrated into `initiative/I0123`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
