# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J020, r1
- Source issue or request: CI run 51455185463 of pull request #104, at 6f90f16958f54a89cf0ec0a60a80b836b2d12034.
- Trusted authorization reference: the plan Decisions of 2026-12-23 (start of I0127, with guard and authority code and the integration of each job approved; J020 added).
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j020-a001` in its worktree only. No package changes.
- Operation ownership: coordinator inline, because the causes are known and the change is small. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J020-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the three failed tests pass on Linux and Windows, and the `Run:` line of a dispatch on Windows holds `~/...`.
- Why this work is needed: the pull request of the initiative cannot merge, and on Windows a worker would copy a path with the name of the user into a published record.
- Size: S, one expression in the dispatch launch and three test corrections, with a review
- Indicative time: about one hour with the review, a guide and not a limit. Source: the size of the change.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-dispatch-core.mjs`: `prepareWindowsAcpxHome` returns an environment whose `HOME` and `USERPROFILE` are a temporary directory. `dispatch` builds `inheritedEnv` from it and then reads the home directory for the `Run:` line from `inheritedEnv`, so on Windows it compares with the temporary directory.
  - `tests/isswf-dispatch.mjs`: the case `run-line` runs only the platform of the host. Other cases already pass `platform: 'win32'` on Linux.
  - `tests/isswf-foreign-projects.mjs`: the stand-in program is a shell script. With `core.autocrlf=true` the prepared worktree holds it with CRLF, so its first line names no program.
  - `tests/run-usage.mjs`: `gitCommonDir` writes the drive letter in lower case on purpose, and the expected value keeps the one of the host.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the three failed tests exist; the `Run:` line has no test with the Windows platform on Linux.
  - Build: one packaged file changes, with no new file.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: `prepareWindowsAcpxHome` and `dispatch` each read the home directory of the user; one line does not justify a helper.
- Included paths or behavior:
  1. `tools/isswf-dispatch-core.mjs` reads the home directory from the environment the caller gave.
  2. `tests/isswf-dispatch.mjs`: the `Run:` line is also checked with `platform: 'win32'` on any host.
  3. `tests/isswf-foreign-projects.mjs`: the fixture keeps the bytes of its files, and a factory path inside JSON text is recognized with escaped separators.
  4. `tests/run-usage.mjs`: the expected drive letter is in lower case.
  5. `.factory/initiatives/I0127/ci-misses.md` with the three failures.
- Explicit exclusions: the temporary acpx home, `gitCommonDir`, the CI workflow, and any other behavior of a dispatch.
- Acceptance criteria:
  1. With `platform: 'win32'` the `Run:` line holds `~/...` for a record directory inside the home directory, and the child still gets the temporary home.
  2. `tests/isswf-foreign-projects.mjs` passes with and without `core.autocrlf=true`.
  3. The Windows jobs of CI pass.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`, also with `core.autocrlf=true` given as CI gives it
  - `node tests/run-usage.mjs .`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-dispatch.mjs .`. The CI logs are the RED evidence of the other two.
- Methodology considered:
  - isswf-writing: not selected: no guide changes
  - isswf-interview: not selected: the specification has no gaps, because the failed checks define the outcome
  - researcher: not selected: the causes are known from the CI logs and the code
  - planner: not selected: one S unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: the acceptance is covered by existing test files and CI
  - isswf-debug: not selected: the causes are known
  - isswf-tdd: selected: the injected platform is a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the selected skill and the reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for another value that a Windows dispatch reads from the replaced environment, and for a test correction that hides a real defect.
- Coverage of the acceptance by tests: `tests/isswf-dispatch.mjs` for criterion 1, `tests/isswf-foreign-projects.mjs` for criterion 2, the CI run for criterion 3. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 6f90f16958f54a89cf0ec0a60a80b836b2d12034
- Referenced input paths: `.factory/initiatives/I0127/plan.md`
- Grounding or prior evidence: the logs of CI run 51455185463; the Linux failure reproduced locally with `core.autocrlf=true` (coordinator, 2026-12-23).
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J019, merged into `initiative/I0127`.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0127-j020-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0127/jobs/J020/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none, the coordinator writes the change.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j020-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 0 worker calls, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
