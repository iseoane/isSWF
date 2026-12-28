# Job brief

## Identity and authorization

- Job ID and brief revision: I0142 J001, r1
- Source issue or request: `.factory/initiatives/I0142/plan.md`, J001, and P1, P2 and P3 of `.factory/retrospectives/2026-12-28-i0139-i0140.md`.
- Trusted authorization reference: the plan Decisions 2026-12-28, "Ok a todas" and "A".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0142-j001-a001` in its worktree. No push, no model call.
- Operation ownership: a worker implements. The coordinator owns Git remote operations, the Windows runs in CI, review and integration.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0142-J001-r1
- Memory and index: Engram project `isswf`; not available to a worker. Codegraph: not in a worktree.

## Objective

- Observable outcome: a failed assertion of the ledger or flow test replays as an assertion failure; a brief that names the command `isswf-review-prepare` does not ask for an entry of the skill `isswf-review`; and a test that declares Windows runs on Windows in CI, or a written reason says why not.
- Why this work is needed: each of the three gave a wrong or missing signal in I0139 or I0140, and the last one cost a review round.
- Operator sees or pays: yes: more Windows jobs in each pull request, so more CI minutes. The repository is public and the operator chose it.
- Size: M, three small changes in tests and one pattern, and about 47 more tests in the Windows CI.
- Job kind: ordinary
- Indicative time: about 20 minutes for the first attempt, the time of the M jobs of I0140 and I0141.

## Scope and acceptance

- Impact map:
  - P1: `tests/isswf-ledger.mjs:887`, `tests/isswf-misses.mjs:970`, `tests/isswf-flow.mjs:41` and `tests/git-evidence-mcp.mjs:808` print the first line of a failure without its code. `classifyReplay` in `tools/isswf-review-checks-core.mjs` needs `ERR_ASSERTION` in the output; it does not change.
  - P2: `tools/isswf-record-check-core.mjs:294`, the pattern `/isswf-[a-z\d]+/gu` of `selectedMethods`. `namesResource` in the same file already respects the end of a name. Tests in `tests/isswf-record-check.mjs`.
  - P3: `tests/verification-ci-coverage.mjs`, `ciCoverageGaps` and `workflowTests`; `.github/workflows/quality.yml`, the jobs `platforms-dispatch`, `platforms-review`, `platforms` and `platforms-result`; `.factory/verification.json`, whose rows declare `win32`.
  - Text: `docs/en/development.md:101` says "one of three parallel platform jobs" and `:162` describes the matrix; both have a Spanish mirror. Look for other texts that count the platform jobs, also in `.agents/` and `tooling/quality/stale-statements.json`.
  - `tooling/quality/test-budgets.json` holds the process count of each test, useful to share the tests between jobs.
- Included paths or behavior: the files above, and a test that fails on Windows because of the test itself.
- Explicit exclusions: a change of a tool because it fails on Windows, which the coordinator brings to the operator first; the rows that are not a file of `tests/`; the Linux jobs; `classifyReplay`; the platforms that a row declares.
- Other projects: P2 changes the record check of every project: a brief that names a command such as `isswf-review-prepare` is no longer read as a skill. P1 and P3 are of this repository only.
- Acceptance criteria:
  1. The `FAIL` line of the four scripts holds the error code when there is one, and a failed assertion of each reaches `classifyReplay` as an assertion failure.
  2. A brief whose field names only `isswf-review-prepare` asks for no `isswf-review` entry, one that names `isswf-review` still does, also before a period, a comma, a backtick or the end of a line.
  3. `ciCoverageGaps` reports each `tests/` row that declares `win32` and that no Windows job of a push or pull request runs, by name. A list with a reason for each exempts a row. An entry of the list without a reason, for a test that has no such row, or for a test that a Windows job runs, is reported too.
  4. Every test in that state today runs in new Windows jobs of the workflow, in parallel, planned for less than about 8 minutes each, under the limit of 15. The list of reasons starts empty or holds only a test that cannot run in CI on Windows, with the reason.
  5. In the new jobs a failed test does not hide the next ones: every test step runs with `if: ${{ !cancelled() }}`, and the reader of the workflow accepts that exact condition as no condition.
  6. `platforms-result` requires the new jobs, and a documentation-only change skips them, as the ones that exist.
  7. Each new job installs only what its tests need (Bun, `tooling/quality`, `tooling/host-tests`), with the pinned actions and the same Git settings as the other platform jobs.
  8. The guides describe the platform jobs as they are, in both languages.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-ledger.mjs .`
  - `node tests/isswf-misses.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tests/git-evidence-mcp.mjs .`
  - `node tests/isswf-record-check.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 2, 3 and 5 have cases; 1 with a mutated copy or a forced failure of each script, recorded; 4, 6 and 7 with a run of the workflow on Windows that the coordinator starts.
  - Build: no package change is expected.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the four `FAIL` lines are one short expression each; a shared helper is not needed.
- Selected methods and required evidence:
  - isswf-tdd: for P2 and P3, a commit with the failing cases before the change. The new check of P3 fails on the real workflow before the new jobs exist.
- Methodology considered:
  - isswf-writing: not selected: two sentences of a guide change.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the retrospective already names the lines.
  - planner: not selected: three independent changes.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: nothing is retried or migrated.
  - verification principles: not selected: the Windows run in CI is the evidence, and it is in the acceptance.
  - isswf-debug: not selected: a Windows failure, if there is one, starts a diagnosis then.
  - isswf-tdd: selected: P2 and P3 have a cheap seam.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the workflow keeps its read-only permission and its pinned actions.
  - isswf-performance: not selected: the time of the jobs is measured in CI and only has to stay under its limit.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the job changes the CI workflow and two checks.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e49f2314a77ce2f80693e3b4e0024a973279bc48
- Referenced input paths: `.factory/initiatives/I0142/plan.md`, `.factory/retrospectives/2026-12-28-i0139-i0140.md`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: I0141, closed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0142-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief; the worker owns its attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` on `claude` by its selection entry: `sonnet` medium.
- Checkpoint cadence or stopping point: P1, P2, the failing check of P3, the new jobs, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0142-j001-a001`, integrated into `initiative/I0142`. The coordinator also pushes the candidate to a `ci/` branch to run it on Windows.
- Finite cumulative actor/correction-call and cost limits: one worker call for the implementation, 3 review rounds and 2 correction cycles, plus corrections of a test that fails on Windows by the coordinator; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
