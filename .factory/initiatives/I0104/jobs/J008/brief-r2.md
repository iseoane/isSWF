# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J008, r2 (new target base after J010, J018 and J011; the tests without a row are listed; Windows worker)
- Source issue or request: `.factory/retrospectives/2026-12-16-i0103.md`, proposal P7, accepted by the operator 2026-12-16 ("si").
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator request of 2026-12-17 to take J008 on this Windows machine, recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j008` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's choice for this Windows machine) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J008-r2
- Memory and index: Engram project `isswf`; both available to the coordinator; Codegraph optional for the worker, reading the primary checkout's index.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: Each test that `.github/workflows/quality.yml` runs is run by a row of `.factory/verification.json` with its platforms, or is listed as exempt with a reason (including the tests only `check-quality` runs, which Windows does not get); a test fails when a workflow test has neither; the ten tests of finding F1 are resolved; `windows-identity-failure` names the platforms it applies to.
- Why this work is needed: findings F1 and F2 in `.factory/retrospectives/2026-12-16-i0103.md`.
- Objective (plan): Every CI test has a local check row or a written exemption.
- Size: M.

## Scope and acceptance

- Included: `.factory/verification.json` (rows and `derivedFrom` hashes), a new test beside `tests/verification-covers.mjs` with its own row, its entry in `tools/check-quality.mjs` and its budget in `tooling/quality/test-budgets.json`, en/es development guide.
- Explicit exclusions: other I0104 jobs. Changes to `.github/workflows/`, to the tests being registered, or to `tools/isswf-verify.mjs`; a defect found in one of them is reported, not fixed here.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes (the coordinator runs the job-tier stamp).
  4. The new test fails, naming the test, when a workflow or `check-quality` test has neither a row nor an exemption; when an exemption has no reason, names a test nothing runs, or names a test that has a row; and when a row for a test of the `platforms` matrix omits a platform that the matrix runs it on. Each case has a negative control on fixture data.
- Checks and expected evidence: the new test, `node tests/verification-covers.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --stale`, and one native Windows run of every test that gets a new row, with its wall-clock time and result; wall-clock time of each. The job tier reads its rows at the base, so it does not run the new rows: the individual runs are their evidence. Run one test at a time: this machine has about 3 GB of free memory.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: the job closes a verification gap.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: not selected: no trust boundary change.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Reading map, at the target base:
  - `.github/workflows/quality.yml`, job `platforms`: the tests run directly on Linux and Windows. Job `portable` runs `tools/check-quality.mjs` on Linux only.
  - `tools/check-quality.mjs`, `testTable` and the `nodeTask` entries after it: the tests `check-quality` runs.
  - `tests/verification-covers.mjs`: the `NARROW` exemption map is the pattern for the new exemptions; it also checks that each new row's `covers` include every file the test loads.
  - `tooling/quality/unrun-tests.mjs`: existing detection of test names in the workflow text; reuse it if it fits.
- Tests without a row (observed by the coordinator at the target base):
  - Run directly by the workflow, 21, each needs a row for linux and win32: `plan-grant-boundary`, `plan-publication`, `state-migration-publication`, `state-migration-phase`, `state-interruption`, `windows-identity-failure`, `initiative-plan`, `initiative-dependencies`, `initiative-status`, `initiative-snapshot`, `run-usage`, `isswf-memory-use`, `plan-records`, `j030-reverse-protocol`, `skill-wrapper-descriptions`, `git-fixture-helper`, `git-evidence`, `git-content`, `review-checks`, `git-evidence-pi`, `git-evidence-mcp`.
  - Run only on a manual `workflow_dispatch`, 3, exempt because they build and install real packages or hosts: `platform-package`, `host-discovery`, `source-host-isolation`.
  - Run only by `check-quality`, 40: exempt by default, with a reason that says CI runs them on Linux only and Windows gets no CI run. They may share one reason; keep the names listed one by one, so that a new test is never exempt by accident. Give a row instead only where an existing finding shows a need.
  - `windows-identity-failure` only checks message formatting, which is platform independent, so its row names both platforms.
- Test coverage of the acceptance: the new test covers criterion 1 and 4 mechanically. Whether each exemption reason is true and each `covers` is sensible needs judgment, so the review is combined.
- TDD evidence: a test-only RED commit in which the new test fails and lists the tests without a row, then a GREEN commit with the rows and exemptions.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): b999fd74593d5dff929027a3369e66f73ae97d10
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None.
- Times: a row needs a timeout that holds on both platforms. The Windows time comes from the worker's runs here; take the Linux time from CI run 49877404611 when it is readable, otherwise say it is unknown.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain.
