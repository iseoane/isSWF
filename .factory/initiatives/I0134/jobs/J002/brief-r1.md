# Job brief

## Identity and authorization

- Job ID and brief revision: I0134 J002, r1
- Source issue or request: `.factory/initiatives/I0134/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-26.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0134-j002-a001` in its worktree only.
- Operation ownership: coordinator inline, because the job is small; the coordinator also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0134-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: `isswf-integrate integrate` refuses a job of an initiative branch while the review of its last correction is missing on the base branch.
- Why this work is needed: the job merges and closes with a review that the base branch does not hold, and the merge risk is read from the older review. The caller asks for the records of the base, and the coverage core also reads the branch.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `tools/isswf-handoff-coverage-core.mjs:171`: `readFrom` adds the head to any other records ref.
  - `tools/isswf-integrate.mjs:404` and `:457`: `jobState` passes the base commit as `records`; `:571` reads the reviews of both refs; `:595` reads the merge risk on the base.
  - `tools/isswf-flow.mjs:240`: asks for each ref apart and joins the answers, so it does not need the joined reading.
  - The push gate and `isswf-handoff coverage` pass no `records` of their own and keep the joined reading (I0108 J030).
  - Tests: `tests/isswf-integrate-initiative.mjs:353`, the control for records only on the branch; `tests/isswf-handoff-coverage-ranges.mjs`, the joined reading; `tests/isswf-flow.mjs`.
  - Guides: `docs/en/review.md:23`, `docs/en/integration.md:72` and their Spanish mirrors.
- Included paths or behavior:
  - An explicit `records` is the only ref read. The head is joined only when the function itself changes to the base branch.
  - The `not-covered` refusal lists the review records that only the branch holds and says to publish them.
- Explicit exclusions: no change to the push gate, to the per-job pull request flow or to how the merge risk is computed; a job that is already merged keeps its recovery.
- Other projects: the rule depends on refs and records, not on this repository; the test repositories are generic.

- Acceptance criteria:
  1. With V001 on the base and V002, the review of the correction, only on the branch, `integrate` refuses with `not-covered` and merges nothing.
  2. That refusal names V002 and the step that publishes it.
  3. With V002 on the base, the same job integrates.
  4. A push of an initiative branch that carries its own reviews is still covered by them.
  5. `isswf-flow` still answers `publish-records` for a reviewed job with unpublished records.
  6. The guides in both languages agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-integrate-initiative.mjs .`
  - `node tests/isswf-handoff-coverage-ranges.mjs .`
  - `node tests/isswf-handoff-coverage.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the listed tests exercise the module; each new behavior gets a failing case first.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the change reuses the existing reader or rule and adds no second one.
- Selected methods and required evidence:
  - isswf-tdd: a test-only RED commit that fails by assertion, then a GREEN commit: the merge that must be refused.
  - isswf-writing: the changed guide paragraphs in both languages and the changelog entry.
- Methodology considered:
  - isswf-writing: selected: a guide changes.
  - isswf-interview: not selected: the operator asked for these corrections (Decisions 2026-12-26).
  - researcher: not selected: the defect is reproduced.
  - planner: not selected: one small job.
  - design principles: not selected: no data shape or module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: not selected: the regression cases of isswf-tdd cover the defect.
  - isswf-debug: not selected: the cause is known and reproduced.
  - isswf-tdd: selected: a cheap local regression test exists for the module.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no access or sensitive data changes.
  - isswf-performance: not selected: nothing to measure beyond the existing process budgets.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for each selected skill.

## Independent review

- Required: yes, semantic: the tests cover the listed forms, and the review judges the ones that they do not.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a caller of the coverage core that needed the joined reading.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bab54cdb095928c71a2fca6f670d75b6c80fd959
- Referenced input paths: `.factory/initiatives/I0134/plan.md`
- Grounding or prior evidence: `.factory/initiatives/I0133/results-opus-low.md`
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001 integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0134-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0134-j002-a001`, integrated into `initiative/I0134`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-26.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
