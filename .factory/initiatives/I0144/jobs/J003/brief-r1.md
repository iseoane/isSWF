# Job brief

## Identity and authorization

- Job ID and brief revision: I0144 J003, r1
- Source issue or request: `.factory/initiatives/I0144/plan.md`, J003; P2 of `.factory/initiatives/I0144/report.md`.
- Trusted authorization reference: the plan Decisions 2026-12-30, "Ok adelante con tus recomendaciones"; the question said that the yes covers the change of the CI workflow.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0144-j003-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: one step changes its place. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`.
- Coordinator-assigned ID; do not reuse it: I0144-J003-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: a pull request waits less for its slowest Windows job.
- Why this work is needed: `review handoff and preparation` took 508 s on Windows, 171 s of them in the replay script. `Windows tests - tools and records` took 66 s.
- Operator sees or pays: yes: a shorter wait for CI. No cost.
- Size: XS
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size has a recorded time.

## Scope and acceptance

- Impact map:
  - `.github/workflows/quality.yml` line 174: the step of `platforms-review`, which runs on Ubuntu and Windows. It moves to `windows-tools`, line 463, whose steps have the form `Run <name>`, `if: ${{ !cancelled() }}`.
  - `tools/check-quality.mjs`: `Portable checks` runs the script on Linux through its table, so Linux keeps it.
  - `platforms-review` installs Bun and `windows-tools` does not: the script and its fixture do not use Bun. Both jobs set `core.autocrlf` and take the whole history.
  - `.factory/verification.json`: the `derivedFrom` hash of the workflow, in the same commit.
  - `tests/verification-ci-coverage.mjs`: checks that CI runs what the file names.
- Included paths or behavior: the workflow and the verification file.
- Explicit exclusions: any other step, limit or job; the script.
- Other projects: none affected: the workflow is not part of the package.
- Acceptance criteria:
  1. `tests/isswf-review-prepare-replay.mjs` runs on Windows in `windows-tools`, on Linux in `Portable checks`, and no longer in `platforms-review`.
  2. No other step changes, and the result job still requires both jobs.
  3. The times of the jobs in the first pull request are written down in the plan. This one is checked after the review, because the pull request does not exist yet.
- Checks and expected evidence: all exit 0.
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/verification-covers.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `git diff --check`
- Quality inventory:
  - Lint: not affected.
  - Tests: the coverage of CI has its test.
  - Build: not affected.
  - Dead code: not affected.
  - Duplicated logic: the script stops running twice on Linux.
- Selected methods and required evidence: None.
- Methodology considered:
  - isswf-writing: not selected: no text changes.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the audit measured the facts.
  - planner: not selected: one step.
  - design principles: not selected: no contract changes.
  - execution principles: not selected: the steps stay independent.
  - verification principles: not selected: a test and the CI itself cover the acceptance.
  - isswf-debug: not selected: there is no defect.
  - isswf-tdd: not selected: no code changes.
  - property tests: not selected: no input is parsed.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: no permission of the workflow changes.
  - isswf-performance: not selected: the CI times of the pull request are the measurement.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: None.

## Independent review

- Required: yes, combined: the job changes the CI workflow.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 465f602fbbff5e4d3173178dcf0fba1480292316
- Referenced input paths: `.factory/initiatives/I0144/plan.md`, `.factory/initiatives/I0144/report.md`
- Grounding or prior evidence: the measurements of the report. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0144-j003-a001`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the change, then the attempt record.
- Delivery destination: `origin`, branch `i0144-j003-a001`, integrated into `initiative/I0144`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The operator granted the merge to `main` on green CI.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
