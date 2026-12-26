# Job brief

## Identity and authorization

- Job ID and brief revision: I0133 J001, r1
- Source issue or request: `.factory/initiatives/I0133/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-26.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Records of I0133 on `main`, local repositories for the cases outside the project, and 12 review calls.
- Operation ownership: coordinator inline. The reviewers under examination are dispatched with `isswf dispatch`.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-handoff.
- Coordinator-assigned ID; do not reuse it: I0133-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the operator knows how many of 8 known defects the current reviewer finds, and how many false alarms it raises on 4 clean candidates.
- Why this work is needed: the model, effort and methodology of the reviewer change without a measure of what each change gains or loses.
- Size: M.
- Indicative time: unknown; no finished job of this kind has a recorded run.

## Scope and acceptance

- Impact map:
  - `.factory/initiatives/I0133/cases.md`: the cases, answers and scoring rules, committed in c71fbf91 before the first review.
  - `tools/isswf-review-prepare.mjs:151`: a handoff needs the job in progress and its brief at the checkpoint, so each case uses the original checkpoint of its job.
  - `tools/isswf-dispatch.mjs:12`: the launch of each review.
  - No code, guide or instruction changes, so there are no consumers.
- Included paths or behavior:
  - One local repository for each case, which holds only the history up to its candidate and its checkpoint. Neither the later records nor `cases.md` exist in it.
  - One fixed copy of the factory at f39bc87c06d1b6024f7dec7c4d897c62f6d20947 for all reviews, so that the methodology does not change between cases.
  - One first-round review for each case, one after another, and its report kept under I0133.
  - The score, with the rules of `cases.md`.
- Explicit exclusions: no change of model, effort or methodology; no second configuration; no change to the records of the original jobs.
- Other projects: nothing is packaged, and no tool or guard changes.

- Acceptance criteria:
  1. The 12 reviews run with the same factory copy, model and effort, and each result is kept or its failure is stated.
  2. No reviewer could read the answers or a later record.
  3. Each report is scored with the rules of `cases.md`, and every doubtful score says why.
  4. The result states tokens, time and limits.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: not applicable, no code.
  - Tests: no new test; the recorded RED and GREEN commits show the defects.
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: the scoring rules live only in `cases.md`.
- Selected methods and required evidence:
  - isswf-handoff: the handoff and digest of each case, made by `isswf-review-prepare`.
- Methodology considered:
  - isswf-writing: not selected: only records are written.
  - isswf-interview: not selected: the operator accepted the cases and rules (Decisions 2026-12-26).
  - researcher: not selected: the cases come from this repository's records.
  - planner: not selected: one job.
  - design principles: not selected: no data shape or boundary changes.
  - execution principles: not selected: the reviews run one after another and are not retried automatically.
  - verification principles: not selected: the known defects are already reproduced.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: not selected: no code.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no access changes.
  - isswf-performance: not selected: tokens and time are recorded, not optimized.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: selected: every reviewer needs an exact handoff.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for the selected skill.

## Independent review

- Required: no: the job changes no product file. The operator can check each score against the kept report and `cases.md`.
- Criteria: not applicable.
- Constraints: not applicable.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c71fbf913a0caeffdc5b2de05685a2f04d357c0d
- Referenced input paths: `.factory/initiatives/I0133/plan.md`, `.factory/initiatives/I0133/cases.md`
- Grounding or prior evidence: the first review record of each case.
- Pending decisions: whether to compare a second configuration, after this result.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, for I0133 records only.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: reviewers `opus`, `low`, as the selection entry says.
- Checkpoint cadence or stopping point: after the 12 reviews and their score.
- Delivery destination: `origin/main`, records only.
- Finite cumulative actor/correction-call and cost limits: 12 review calls. A call that ends without a report is not repeated without saying so.
- Commit policy: records-only commits with no attribution trailers.
- Integration decision: not applicable, no code.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
