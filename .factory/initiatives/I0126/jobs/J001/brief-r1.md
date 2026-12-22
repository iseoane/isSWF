# Job brief

## Identity and authorization

- Job ID and brief revision: I0126 J001, r1
- Source issue or request: `.factory/initiatives/I0126/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of I0126 ("Puedes atacar lo de la retro?").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0126-j001-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0126-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the task that `isswf-review-prepare prepare` writes lists every gate-tamper flag of the job by its exact token and asks the reviewer to assess each one.
- Why this work is needed: `isswf-integrate` refuses a flagged job until a passing review names each flag. The reviewer learns the flags only when the coordinator remembers to add them, and a missed one costs another review round (`.factory/retrospectives/2026-12-22-i0125.md`, P1).
- Size: S, one tool that builds the review task, with its test and guide text.
- Indicative time: about 10 minutes, a guide and not a limit. Source: 19 finished first attempts of S jobs from I0114 to I0123, median 10.2 minutes, range 4.6 to 28.3 (the measurement is described in `.factory/initiatives/I0124/jobs/J002/brief-r1.md`).

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-review-prepare.mjs:596` `reviewTask`, called only at `:782` from `prepareReview` (`:657`). `base` there is the reviewed range's base, which in a later round is the previous candidate, so it is not the job's base.
  - `tools/isswf-integrate.mjs:189` `unnamedTamper`, called at `:509` and `:921`: it reads the diff from the merge base of the head and the integration target (the initiative's remote branch, else the remote base branch), and reads the content of each test that is not deleted with `patchLines`. This is the computation to share. `:117` `initiativeTarget` and `:329` resolve the target.
  - `tools/isswf-gate-tamper-core.mjs:46` `gateTamperFlags` and `:73` `unnamedFlags`, which defines the token `gate-tamper:<flag>`. The file has no Node imports.
  - `tools/isswf-risk-floor-core.mjs` also calls `gateTamperFlags`, over paths only and over the reviewed range. It misses the test flags and is a grade floor, not a request to assess.
  - `tools/isswf-flow-core.mjs` `parseRawDiff`, `tools/isswf-plan-core.mjs` `planIntegration`, and `tools/isswf-base-branch.mjs` for the configured base branch.
  - `docs/en/operations.md:388` and `docs/es/operations.md:388`, the preparation command; `:561` in both, the gate.
  - Tests: `tests/isswf-review-prepare.mjs` (task file assertions at `:181` and `:202`, delta round at `:309`), `tests/support/review-prepare-fixture.mjs` (a project without a remote), `tests/isswf-gate-tamper.mjs` and the `tests/isswf-integrate*.mjs` files.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the files above; no current test covers flags in the task.
  - Build: none.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the change set of `unnamedTamper` must be shared with the preparation, not copied.
- Included paths or behavior:
  1. The preparation computes the flags with the same function the integration uses to build the change set, over the whole job: from the merge base of the candidate and the integration target to the candidate, test contents included. When no remote ref of the target exists in the project, it uses the brief's target base.
  2. When there are flags, the task lists each distinct token `gate-tamper:<flag>` once with the paths that raise it, and asks the reviewer to assess each one and write its exact token in the report.
  3. A job without flags gets no such text.
  4. In a later round, with or without `--since`, the flags still cover the whole job.
  5. Both guides describe it at the preparation command.
- Explicit exclusions: the flags themselves, what the integration gate accepts or refuses, the risk floors, the code-only review, the review template, `REVIEW.md` and the dispatch guard.
- Acceptance criteria:
  1. A job that changes a check tool and one that removes an assertion or adds a skip in a test each get their tokens in the task.
  2. A job without flags gets a task with no `gate-tamper:` token.
  3. A delta round whose own range raises no flag still lists the flag an earlier commit of the job raised.
  4. A change that is already in the integration target, and not part of the job, raises no flag in the task.
  5. The integration tests pass without a change to their expectations.
  6. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/isswf-integrate-initiative.mjs .`
  - `node tests/isswf-integrate-recovery.mjs .`
  - `node tests/isswf-integrate-refusals-ci.mjs .`
  - `node tests/isswf-integrate-refusals-state.mjs .`
  - `node tests/isswf-integrate-refusals.mjs .`
  - `node tests/isswf-integrate.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-review-prepare.mjs .`: a commit that only adds the tests fails, and the commit that adds the behavior passes. The guide wording has no honest RED; the attempt says so.
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes both operations guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the repository and its history.
  - planner: not selected: one S job.
  - design principles: selected: the integration and the preparation come to share one computation.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the preparation test has a cheap behavioral seam.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no slowness.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: where the shared computation lives and why. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a job whose task would list fewer flags than the integration then asks for. It names each gate-tamper flag of the diff with its conclusion.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b4862a97abfa439fe9e9058cff98dd0341ea6569
- Referenced input paths: `.factory/initiatives/I0126/plan.md`, `.agents/hosts/claude-code.md`, `.factory/retrospectives/2026-12-22-i0125.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0126-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0126/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0126-j001-a001`, integrated into `initiative/I0126`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
