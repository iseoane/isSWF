# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J010, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J010.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j010-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J010-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the tests of this repository leave nothing in the temporary folder, and the full check fails naming the test that does.
- Why this work is needed: About 2,900 `isswf-*` folders had collected in `/tmp`, which is memory on this machine. All of them came from tests that never remove their folder, or that remove it only when they pass. Nothing reports it.
- Size: S, six tests that clean up and one check in the runner of the full suite
- Indicative time: about 25 minutes, a guide and not a limit. Source: J004 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - No cleanup at all: `tests/isswf-worktree.mjs:11`, `tests/factory-tools-install.mjs:9`, `tests/release-source-batch.mjs:11` and `:96`, `tests/package-metadata.mjs:10`.
  - `tests/isswf-command-guard.mjs`: the helper that makes a folder from a prefix (`mkdtemp(join(tmpdir(), prefix))`) and the `nogit-guard-` folder after it are not removed. Other folders of that file are removed, some of them outside a `finally`.
  - `tests/isswf-review-prepare-replay.mjs:41` writes a fixture test that sets the parent of the replay worktree to mode 0o500. `runAtCommit` in `tools/review-checks.mjs` makes that parent (`isswf-review-checks-`) and cannot remove it then. The test unlocks one parent, at line 202, but the fixture runs more than once.
  - `tools/check-quality.mjs` starts each test through `scriptTask`, which already gives it its own spawn log and environment. `tooling/quality/test-budgets.mjs` holds the helpers that it shares with `tests/check-budgets.mjs`. The host tests and the platform steps of `.github/workflows/quality.yml` start tests without this runner.
  - Node reads the temporary folder from `TMPDIR` on Linux and macOS, and from `TEMP` or `TMP` on Windows.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: nothing checks what a test leaves behind.
  - Build: no packaged file changes.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: many tests make and remove a folder; use one form and do not rewrite the tests that already clean up.
- Included paths or behavior:
  1. The six tests remove what they create, also when an assertion fails. A folder that a test locks on purpose is unlocked and removed, on every run of the fixture.
  2. `check-quality` gives each test a temporary folder of its own inside one folder of the run, through the variables that Node, Git and npm read on each platform. After a test ends, the runner looks in its folder. If something is left, the check fails and names the test and the entries, at most a few of them. A test that failed for another reason keeps its own failure as the first one.
  3. The runner removes the folder of the run at the end, also after a failure, and also when a test left an entry without write permission. It touches nothing outside that folder.
  4. Any other test that the new check reports is corrected in the same way.
  5. `docs/en/development.md` and its Spanish mirror say in a few lines that a test leaves nothing behind and what the check reports.
- Explicit exclusions: the behavior of the product's tools, such as the message of `review-checks` when it cannot remove its folder, a cleanup of folders that already exist in the temporary folder, a new runner for the platform steps, and changes to what the tests assert.
- Acceptance criteria:
  1. Each of the six tests, started with an empty temporary folder, leaves it empty when it passes. For at least one of them the attempt shows the same with an assertion made to fail.
  2. A test of the runner's helper shows that a leftover file, a leftover folder and a leftover folder without write permission each fail with the name of the test, that a clean test passes, and that the folder of the run is gone afterwards.
  3. The variables for Linux and for Windows are covered by that test on either platform.
  4. `node tools/check-quality.mjs` passes at the candidate and leaves nothing new in the temporary folder. This job changes the full check, so it runs once here.
  5. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/check-budgets.mjs .`
  - `node tests/isswf-worktree.mjs .`
  - `node tests/factory-tools-install.mjs .`
  - `node tests/release-source-batch.mjs .`
  - `node tests/package-metadata.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `node tests/review-checks.mjs .`
  - `node tools/check-quality.mjs`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/check-budgets.mjs .`, or with the test file that holds the new cases, for the report of a leftover.
  - isswf-writing: the guide says it briefly.
- Methodology considered:
  - isswf-writing: selected: the job adds a few lines to a guide in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the report of a leftover is a helper with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the runner and the tests.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a removal that could reach a folder the run did not create, for a leftover that the check does not see, for a test that now hides its own failure, and for a variable that Windows does not read. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: cases for the helper, and the full check itself; the review reads the guide. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f81c71a923f89fac6e5159746aeaf889231c8e73
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J005, integrated into `initiative/I0127`. It runs in parallel with J009 (Decisions 2026-12-23).
- Exclusive writable checkout or worktree: `i0127-j010-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J010/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j010-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
