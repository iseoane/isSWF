# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J017, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J017.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Performance proposals", in which the operator approves this job.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j017-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-performance, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0127-J017-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the job tier of this repository takes clearly less time with the same checks and the same evidence: the longest checks start first, two tests stop waiting for timers that nobody needs, and a test that the tier already ran is not run again to count its processes.
- Why this work is needed: The performance audit (J012, A001, proposals 1 and 2) measured a job tier of about 307 s. The coordinator repeated it on a quiet machine, both orders back to back: 330 s with the current order and 273 s with the longest checks first and the timers cleared, the same 72 checks passing. When the budgets file or the test support changes, `test-budgets` runs 112 scripts, of which 74 are also rows of the tier. The coordinator ran those 74 rows once in their own environment with the process counter: all pass and all counts are within the budgets.
- Size: M, an opt-in field of the verification runner, its consumer, the order of the rows and two tests
- Indicative time: about 60 minutes, a guide and not a limit. Source: the code jobs of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - Runner: `tools/isswf-verify.mjs`, `parseVerification` (177), `execute` (337), `mapLimit` (411), `writeStamp` (560, pairs `selected[index]` with `results[index]`) and `verify` (623). Checks start in the order of the file at the base, and a row with `exclusive` waits for the running ones and holds the later ones. `docs/en/verification.md:33` promises that the results keep the order of the file.
  - Consumer: `tools/check-test-budgets.mjs`. It runs the selected scripts with `GIT_CONFIG_GLOBAL=/dev/null`, its own 60 s limit and the counter, so its runs are not the runs of the rows. Rule and counter: `tooling/quality/test-budgets.mjs` (`countingEnvironment`, `countSpawns`, `evaluateScripts`) and `tooling/quality/spawn-counter.mjs`.
  - Rows: `.factory/verification.json`. `test-budgets` is `exclusive` and stands at index 22 of 92. `check-quality` is `exclusive` and of the initiative tier.
  - Timers: `tests/exec-interruption.mjs` (lines 227, 252 and 302) and `tests/state-interruption.mjs` (309) race a promise against a `sleep` of 15 to 30 s that keeps the process alive after the race ends.
  - Readers of the manifest: `tests/verification-ci-coverage.mjs`, `tools/isswf-review-prepare.mjs`, `tests/check-test-budgets.mjs` (reads the row), `tests/isswf-verify.mjs` with the `-stale` and `-records` files, `.agents/skills/isswf-setup/SKILL.md:118` (lists the fields).
  - Guides: `docs/en/verification.md`, `docs/en/development.md:63-65` and their mirrors in `docs/es/`.
- Quality inventory:
  - Lint: oxlint on `tools` and `tests`.
  - Tests: the runner and the budget check have their own tests with fixture repositories.
  - Build: no new packaged file is expected.
  - Dead code: Knip in the full check.
  - Duplicated logic: the budget rule stays in `tooling/quality/test-budgets.mjs`.
- Included paths or behavior:
  1. Unit 1, its own commit: the rows of `.factory/verification.json` go from longest to shortest by the measured time, and `test-budgets` goes after every other job row. No row changes its content except as unit 2 says, and none is added or removed. The runner does not sort: a foreign project may rely on its order and on its `exclusive` rows. The guide tells a project owner to put the long checks first.
  2. The two tests clear their timer when the race ends, also when it fails. The limits of the races stay.
  3. Unit 2: one optional field on a check, for example `counts`, names a module of the project. In a run that will start that check, the runner starts every `node` check that stands before it in the file with that module preloaded and a private log of its own. Each check keeps its argv, its limit, its status and its place in the results. The field's check then receives, through one environment variable, a file that lists each finished check with its argv, status, duration and log. The runner creates these files in a temporary folder and removes them, also after a failure.
  4. `tools/check-test-budgets.mjs` uses that list: a selected script whose row ran exactly that script and passed, with a log that holds at least one start, is judged by its count and is not run. Every other selected script runs as today. It reports which counts came from rows. The time share of a count from a row is judged against the limit of that row.
  5. Without the field nothing changes: same environment, order, output and exit codes. `--only test-budgets`, `--all` and a run of the command by hand work without a list and measure everything themselves.
  6. An unusable value of the field is `verification-invalid` with the row and the reason, as for the other fields.
  7. Both guides explain the field and the order. Statements that became false go to `tooling/quality/stale-statements.json`, and `CHANGELOG.md` has an entry under "Unreleased" for what an owner of any project can use.
- Explicit exclusions: removing or weakening a check, the budgets and their tolerance, `tools/check-quality.mjs`, a runner that sorts checks or remembers durations, the CI workflow, `REVIEW.md`, and the release procedure.
- Acceptance criteria:
  1. In a back-to-back comparison on this machine, base and candidate, with every budgeted script selected in both, the tier is faster and the same checks pass. The attempt gives both times. No fixed number is required.
  2. No budgeted script that is a passed row of the run starts a second time in that run. A test shows it.
  3. Negative tests in fixture repositories: a counted row that fails fails as itself, and its script is measured again by the budget check; a row that times out does the same; a row over its budget makes the budget check fail and name it; a missing, empty or unreadable log or list makes the script run again and never counts as a pass.
  4. A fixture project with `.isswf/`, its own checks and no budget tool behaves the same before and after. Another one that uses the field with a counter of its own works.
  5. The results stay in the order of the file, the stamp covers the same checks, and `exclusive` keeps its meaning.
  6. The checks pass on Windows by construction: paths with spaces in the preload, `NODE_OPTIONS` already set by the caller, and a run nested inside a counted run are covered by tests.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-verify.mjs .`
  - `node tests/isswf-verify-stale.mjs .`
  - `node tests/isswf-verify-records.mjs .`
  - `node tests/check-test-budgets.mjs .`
  - `node tests/check-budgets.mjs .`
  - `node tests/exec-interruption.mjs .`
  - `node tests/state-interruption.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tools/check-test-budgets.mjs`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED commit with only the tests of the new field (the runner hands over the counts, the budget check does not run a passed row again) and a separate GREEN commit.
  - isswf-performance: the comparison of the first acceptance point. The runner reads the rows and their order at the base, so a normal tier of this branch does not show the change. Measure on scratch clones with a scratch base commit that holds the new file, with `--base <that commit> --no-stamp`, and say so in the attempt. Do not start a timing while another heavy process runs.
  - isswf-writing: the reader of each changed guide and where the rule has its one home.
- Methodology considered:
  - isswf-writing: selected: two guides change in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: the verification file gains an optional field
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the hand-over of the counts is new behavior with a cheap seam in fixture repositories
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: selected: the job must show a gain on the same workload
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md`, applied to the new field.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a way to pass without a test having run and passed, checks that a project without the field sees no difference, and judges whether the timing supports the claim. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the fixture tests cover the field and its failures; the gain is measured by hand and not asserted. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d4561ec681117e94bbbb1a1bfdaeeaa55170726d
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J012, whose measurements it uses.
- Exclusive writable checkout or worktree: `i0127-j017-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J017/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j017-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
