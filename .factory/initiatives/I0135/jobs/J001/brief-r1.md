# Job brief

## Identity and authorization

- Job ID and brief revision: I0135 J001, r1
- Source issue or request: `.factory/initiatives/I0135/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-26: "Ok" and "Arranca la iniciativa".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Records of I0135 on `main`, and local clones outside the project to run tests. No review call.
- Operation ownership: coordinator inline. No dispatch.
- Profile path and applicable skills: `.agents/roles/worker.md`; none.
- Coordinator-assigned ID; do not reuse it: I0135-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a second set of cases with their answers and scoring rules, written before any rule or review, that J002 uses to compare the old and the new references.
- Why this work is needed: the new rules come from four cases of I0133, so an improvement on those alone proves little, and I0133 did not measure false alarms.
- Size: S.
- Indicative time: unknown; no finished job of this kind has a recorded run.

## Scope and acceptance

- Impact map:
  - `.factory/initiatives/I0135/cases.md`: the only product of the job. J002 reads it; no reviewer under examination may.
  - `.factory/initiatives/I0133/cases.md`: the scoring rules and conditions that the new set reuses.
  - No code, guide or instruction changes, so there are no consumers.
- Included paths or behavior:
  - Eight defective cases that I0133 did not use, which cover the four kinds of miss that J002 addresses and other kinds too.
  - Four clean cases, each small enough to read whole. The coordinator reads the full diff, runs its tests and tries inputs of its own, and checks that no later commit corrects the changed lines.
  - For each defect in code, its RED and GREEN commits run again.
  - The number of reviews that J002 would need, with its cost estimate from I0133.
- Explicit exclusions: no review call; no change to the references; no change to the records of the original jobs.
- Other projects: nothing is packaged, and no tool or guard changes.

- Acceptance criteria:
  1. The set holds defective and clean cases that I0133 did not use, with answers and scoring rules, committed before any review and before any change of the references.
  2. Each clean case states what was read, run and tried, and what that does not cover.
  3. Each defect in code has a RED that fails and a GREEN that passes, run again in this job.
  4. The operator gets the cases, the number of reviews and the estimate, and no review runs before the answer.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: not applicable, no code.
  - Tests: no new test; the recorded RED and GREEN commits run again.
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: the scoring rules live only in `cases.md`.
- Selected methods and required evidence: none.
- Methodology considered:
  - isswf-writing: not selected: only records are written.
  - isswf-interview: not selected: the operator accepted the plan (Decisions 2026-12-26).
  - researcher: not selected: the cases come from this repository's records.
  - planner: not selected: one job.
  - design principles: not selected: no data shape or boundary changes.
  - execution principles: not selected: no operation is retried automatically.
  - verification principles: not selected: the recorded tests reproduce the known defects.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: not selected: no code.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no access changes.
  - isswf-performance: not selected: nothing is measured here.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: no review is prepared.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: None.

## Independent review

- Required: no: the job changes no product file. The operator sees the cases before they are used.
- Criteria: not applicable.
- Constraints: not applicable.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 62d8414599c9986ccd7379fcbcc22c7488cdcbc5
- Referenced input paths: `.factory/initiatives/I0135/plan.md`, `.factory/initiatives/I0135/cases.md`
- Grounding or prior evidence: the first review record of each case.
- Pending decisions: the number of reviews of J002, after this result.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, for I0135 records only; clones for test runs outside the project.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable, no dispatch.
- Checkpoint cadence or stopping point: after `cases.md` is committed.
- Delivery destination: `origin/main`, records only.
- Finite cumulative actor/correction-call and cost limits: 0 review calls.
- Commit policy: records-only commits with no attribution trailers.
- Integration decision: not applicable, no code.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
