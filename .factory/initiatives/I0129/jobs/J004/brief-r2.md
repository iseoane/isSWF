# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J004, r2 (r1 with another implementer; scope and acceptance are unchanged)
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J004; the close report of I0128.
- Trusted authorization reference: the plan Decisions of 2026-12-24 that add J004 and start the initiative.
- Request mode: started; first attempt, continued. The host stopped its worker for low memory before the first commit.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j004-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: coordinator inline, because r1 allowed one worker call and the machine is short of memory. The coordinator starts from the uncommitted work of the stopped worker (dispatch `eb10a1dd-ed9c-4df0-886a-394fbcca5a3c`), and owns the commits, the Git remote operations and the integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-performance for the measurement, isswf-writing for the guide sentence.
- Coordinator-assigned ID; do not reuse it: I0129-J004-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the checks of `tests/bun-release.mjs` run in two scripts, each with room below its time limit.
- Why this work is needed: the script takes about 40 s alone, against the 48 s (80 % of 60 s) at which the budget rule fails it. In I0128 an initiative run reached 83 % on a loaded machine and failed with every check passing.
- Size: S.
- Indicative time: about 10 minutes, a guide and not a limit. Source: the median of S jobs in the I0124 J002 brief, 10.2 minutes.

## Scope and acceptance

- Impact map: read at the target base.
  - `tests/bun-release.mjs` (487 lines): `prepareLegacy` (line 101) builds a Node release and pins a project to it; `verifyLegacy` (line 129) migrates that project with the packed Bun executable, rolls it back and expects the refusal without Node. Both run beside two Bun builds, an npm pack and install, and the checks of the modern project, and share the fixture, the environment, the run helpers and the clean-up on a signal.
  - `tools/check-quality.mjs`: `testTable` (line 225), the printed results (line 474) and the closing sentence (line 490), which names `bunReleaseResult` as the real artifact check.
  - `tests/verification-ci-coverage.mjs` (line 641): `bun-release` has no row in `.factory/verification.json`; it is in the named exemptions as `QUALITY_ONLY`. That is its entry for the verification file, and the new script needs the same one.
  - `tooling/quality/test-budgets.json` (line 2): one number per platform; the `win32` one is the count without Bun.
  - `docs/en/development.md` and `docs/es/development.md` (lines 63 and 91): the `win32` budget sentence and the Bun check.
  - `.factory/verification.json` derives from `tools/check-quality.mjs`, so its hash changes with it (`isswf-verify --stale`).
  - CI runs both through `tools/check-quality.mjs` in `.github/workflows/quality.yml`; `tests/unrun-tests.mjs` fails for a test that nothing runs.
  - `tests/state-interruption.mjs` (line 15) only mentions the script in a comment.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the script is the subject.
  - Build: the script builds Bun and Node releases itself.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the fixture, environment, run helpers and signal clean-up go to one module in `tests/support/`, not to a copy.
- Included paths or behavior:
  - A new script, `tests/bun-release-legacy.mjs`, holds the migration from the old Node release, its rollback and the refusal without Node. It builds only what it needs.
  - The first script keeps everything else.
  - The new script may run the executable of the built release directly instead of the npm-installed copy, because the first script keeps the proof that the installed copy is the same release. Say in the attempt which one it uses.
- Explicit exclusions: the 60 s limit, the 80 % rule and any other budget; `.github/workflows/`; the tools under test.

- Acceptance criteria:
  1. Every assertion of today's script is in one of the two. The attempt holds a table that maps each group of assertions to its script.
  2. Alone on this machine, each script takes well under 48 s; aim at 30 s or less. The attempt records three runs of each and three of the old script at the base, one at a time, with the available memory.
  3. The new script skips without Bun, fails when `ISSWF_TEST_BUN` names a compiler that is absent, removes its folder on success, failure, SIGINT and SIGTERM, and honors `ISSWF_KEEP_BUN_RELEASE` and `ISSWF_TEST_BUN_TMPDIR`, as the first does.
  4. The new script has its entry in `testTable`, the printed results, the budgets for both platforms and the named exemptions. The budget of the first script is lowered to its new count.
  5. The guides in both languages and the closing sentence of `tools/check-quality.mjs` are true for two scripts.
  6. The total time of the two is reported against the old one, so the cost of the extra build is visible.
- Checks and expected evidence: all exit 0.
  - `node tests/bun-release.mjs .`
  - `node tests/bun-release-legacy.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/unrun-tests.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-performance: the comparable runs of criterion 2.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the operator accepted the proposal with its behavior (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: not selected: no contract or data shape changes.
  - execution principles: not selected: no retry, migration or parallel ownership in the change itself.
  - verification principles: selected: the split must not lose a check.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: not selected: the change moves tests and adds no behavior, so there is no honest RED.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: selected: the job exists for a time limit.
  - isswf-observability: not selected: the quality run already reports time and spawns.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: the table of criterion 1. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the shared module.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

A test in a foreign project is not needed: nothing that isSWF ships changes.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for an assertion that was lost or weakened.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0d83c013b47b3238e5ef681f5270bd8200098046
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: Windows runs of the Bun part exist only in the manual measurement workflow; the `win32` budget stays the count without Bun.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. It also owns `.factory/initiatives/I0129/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the implementation, which the coordinator does in its own session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j004-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: no worker call is left, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
