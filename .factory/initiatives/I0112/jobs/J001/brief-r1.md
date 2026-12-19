# Job brief

## Identity and authorization

- Job ID and brief revision: I0112 J001, r1
- Source issue or request: `.factory/initiatives/I0112/plan.md`, J001 and its Decisions entry of 2026-12-19.
- Trusted authorization reference: operator 2026-12-19 in conversation ("No lo apuntes hazlo!"), recorded in the I0112 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0112-j001-a001` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0112` after a passing review and a job-tier stamp, then the initiative pull request.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0112-J001-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; none.

## Objective

- Observable outcome: on a pull request that changes code, the platform tests run as three parallel jobs per operating system, so the slowest Windows leg takes about 6 minutes instead of about 14, with the same tests on the same platforms and events.
- Why this work is needed: in run 50480882579 the windows-latest leg of `Package and host discovery` took 14 min 12 s. Its slowest steps were the acpx dispatch launcher test (239 s) and review preparation (174 s); every other step took under 50 s. Hosted runner minutes are free for this public repository, so parallel jobs cost only concurrency.
- Objective (plan): Pull request CI finishes sooner: the platform test job runs as three parallel jobs per operating system instead of one, with every test still on Linux and Windows.
- Size: S, one workflow and the test that reads its shape.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `.github/workflows/quality.yml`: the `platforms` job (line 138, `name: Package and host discovery (${{ matrix.os }})`) becomes three jobs. Each has the same `needs: classify`, the same `if:`, the same `ubuntu-latest`/`windows-latest` matrix with `fail-fast: false`, the same `env` (`core.autocrlf`), and the setup steps it needs (checkout, setup-node, setup-bun, the Windows-only analysis tools and Lint, and the host test dependencies where a test needs them).
    - Job A: the acpx dispatch launcher test (`Verify the acpx dispatch launcher with a stand-in ACP agent`).
    - Job B: the review handoff and review preparation tests.
    - Job C: every other step, including the `workflow_dispatch`-only package, discovery and evidence steps and the artifacts, so those stay together.
    - Choose job ids and names that keep `Package and host discovery` recognisable, for example a suffix per part.
    - Pick timeouts that leave room: about twice the measured duration, and no less than 15 minutes for any job.
  - `platforms-result` (`name: Platform checks`, line 285): it needs all three jobs and checks each one's result with the same rule as today: `success`, or `skipped` for a documentation-only change. Its name stays `Platform checks` because the `main` ruleset requires it.
  - `tests/verification-ci-coverage.mjs`: adapt it only as far as the new shape requires, so that it still maps each test to its platforms and events and still refuses a test that runs nowhere or on fewer platforms than its manifest row. Add cases for the split shape to its own tests.
  - `.factory/verification.json`: derivedFrom hashes of the files you change, and any `covers` that a check requires.
  - `docs/en/development.md` and `docs/es/development.md`, only if they name the job.
- Explicit exclusions: no change to the tests themselves, tools, other workflow jobs (`classify`, `docs`, `portable`, identity guard), the ruleset or branch protection; no new dependencies.
- Acceptance criteria:
  1. The workflow has three platform jobs, as above. Every `node tests/*.mjs` step and the `claude plugin test` step that the `platforms` job ran at the base runs in exactly one of them, on the same matrix platforms and under the same step conditions. The `workflow_dispatch` steps stay in one job.
  2. `Platform checks` fails when any of the three jobs fails or is cancelled. It passes when all of them succeed, or when they are skipped for a documentation-only change.
  3. `node tests/verification-ci-coverage.mjs .` passes on the new workflow. A mutated copy that drops one test step from all three jobs is refused. Show this in the test or in the attempt record.
  4. `node tools/check-quality.mjs` passes on Linux; no model calls.
  5. The attempt record lists, per new job, the steps it runs and the base durations from run 50480882579 summed per job, as the expected Windows time.
- Impact map: at base 74d3c2d97aaef265407599010a1efd000e8a42bd.
  - Consumers of the change: GitHub Actions on pull requests, pushes to `main` and `ci/**`, and `workflow_dispatch`; the `main` ruleset's required check `Platform checks`; `tests/verification-ci-coverage.mjs`, which parses the workflow; `tests/workflow-flow.mjs`, if it reads the job ids; `tools/isswf-ci-state.mjs` and the release procedure if they name the job (grep `platforms` and `Package and host discovery` in `tools/`, `tests/`, `.claude/skills/project-release/`, `docs/`).
  - Existing guards and checks: `tests/verification-ci-coverage.mjs`, the derivedFrom check of `node tools/isswf-verify.mjs`, `tooling/quality/check-docs.mjs`; keep them passing.
  - Reusable helpers and contracts: YAML anchors are not supported by GitHub Actions, so repeat the setup steps per job; keep the pinned action SHAs.
  - Tests: `tests/verification-ci-coverage.mjs` (and its in-file cases), `tests/workflow-flow.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the split-shape cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: setup steps repeat per job by necessity; keep them identical.
- Reading map: the paths of the impact map; `docs/en/development.md` "Quality checks"; Engram project `isswf`.
- Checks and expected evidence: `node tests/verification-ci-coverage.mjs .`, `node tests/workflow-flow.mjs .`, `node tooling/quality/check-docs.mjs`, `node tools/check-quality.mjs` (record its wall-clock time), `git diff --check <base> <candidate>`, and `node tools/isswf-verify.mjs --project <worktree> --tier job` with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: at most a job name in an existing guide.
  - isswf-interview: not selected: the operator asked for this design after the coordinator described it.
  - researcher: not selected: step timings are already measured.
  - planner: not selected: one workflow change.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the coverage test must keep refusing a test that runs nowhere after the split.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: not selected: a configuration split; the coverage test's new cases are written with the change.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: no permission, secret or token change; keep each job's `permissions` and `persist-credentials: false` as at the base.
  - isswf-performance: not selected: the timings come from CI, and the effect is measured on the pull request run.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 74d3c2d97aaef265407599010a1efd000e8a42bd
- Referenced input paths: `.factory/initiatives/I0112/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0112-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0112/jobs/J001/A001.md` before it ends its turn.
