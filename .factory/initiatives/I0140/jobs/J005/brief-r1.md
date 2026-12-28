# Job brief

## Identity and authorization

- Job ID and brief revision: I0140 J005, r1
- Source issue or request: `.factory/initiatives/I0140/plan.md`, J005.
- Trusted authorization reference: the plan Decisions 2026-12-28, "2 si".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Records of I0140 on `main`, local repositories for the cases outside the project, and the review calls below.
- Operation ownership: coordinator inline. The reviewers under examination are dispatched with `isswf dispatch`.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-handoff.
- Coordinator-assigned ID; do not reuse it: I0140-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the operator knows how many of the 8 known defects of I0133 `sonnet` at medium effort finds as a reviewer, next to `opus` at medium effort, and what each costs.
- Why this work is needed: on J002 `sonnet` cost 57% of `opus` as a reviewer and found as many minor defects, but that candidate had no serious defect, so nobody knows whether it finds one.
- Size: S, one exam with cases that exist.
- Job kind: ordinary
- Indicative time: about 40 minutes; a review of I0133 took 2 to 3 minutes.

## The rule, written before the first run

The cases, the answers and the scoring rules are the ones of `.factory/initiatives/I0133/cases.md`. The results of `opus` medium are the ones of `.factory/initiatives/I0133/results-opus-medium.md`: 6 of 8 in the first pass.

1. First pass: `sonnet` medium reviews C01 to C08 and C12 once.
2. With 3 or fewer of 8, it finds clearly less. The exam ends there and `opus` stays.
3. With 4 or more, each case whose result differs from the first pass of `opus` runs twice more. `opus` medium also runs twice more a case that I0133 did not repeat. Only these repetitions are compared, because the first pass chose the cases.
4. `sonnet` counts as comparable when its repetitions detect no more than one fewer than the ones of `opus` on the same cases, and its review of C12 raises no blocking finding that a reading of the code shows to be wrong. With no differing case, it is comparable.
5. When comparable, the coordinator proposes `sonnet` as the reviewer of small ordinary jobs only, for the operator to decide. When not, `opus` stays. Either way this job changes no selection.

A defect reported as a suggestion counts as underrated and not as detected.

## Scope and acceptance

- Impact map:
  - `.factory/initiatives/I0133/cases.md` and the two results files beside it: read, not changed.
  - No code, guide or instruction changes, so there are no consumers.
- Included paths or behavior:
  - One local repository for each case, with only the history up to its candidate and its checkpoint, built as in I0133. The folders of that exam no longer exist.
  - The same fixed copy of the factory, f39bc87c06d1b6024f7dec7c4d897c62f6d20947, with the same two checks of `isswf-review-prepare` turned off.
  - The reports, kept under I0140, and their score.
- Explicit exclusions: a change of any selection; a case outside I0133; another effort.
- Other projects: nothing is packaged, and no tool or guard changes.
- Acceptance criteria:
  1. Every run uses the same factory copy, model and effort, and each report is kept or its failure is stated.
  2. No reviewer could read the answers or a later record.
  3. Each report is scored with the rules of I0133, and every doubtful score says why.
  4. The result applies the rule above as written, states the cost and time, and names every difference with the conditions of I0133.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: not applicable, no code.
  - Tests: no new test; I0133 ran the RED and GREEN commits of the defects.
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: the scoring rules live only in I0133.
- Selected methods and required evidence:
  - isswf-handoff: the handoff and digest of each case, made by `isswf-review-prepare`.
- Methodology considered:
  - isswf-writing: not selected: only records are written.
  - isswf-interview: not selected: the operator approved this exam and its cases (Decisions 2026-12-28).
  - researcher: not selected: the cases and the earlier results exist.
  - planner: not selected: one job.
  - design principles: not selected: no data shape or boundary changes.
  - execution principles: not selected: no run is repeated automatically.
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

- Required: no: the job changes no product file, and anyone can check each score against the kept report and `cases.md`.
- Criteria: not applicable.
- Constraints: not applicable.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 31721b7bc3b811355c8710dac220b2b1e6ab01b1
- Referenced input paths: `.factory/initiatives/I0133/cases.md`, `.factory/initiatives/I0133/results-opus-medium.md`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, for I0140 records only; `~/Work/isSWF-worktrees/r40` for the cases.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: reviewers `sonnet`, `medium`; `opus`, `medium` only for the repetitions of step 3.
- Checkpoint cadence or stopping point: after the first pass, and after the repetitions.
- Delivery destination: `origin/main`, records only.
- Finite cumulative actor/correction-call and cost limits: 9 calls in the first pass and at most 26 repetitions; subscription models only. A call that ends without a report is not repeated without saying so.
- Commit policy: records-only commits with no attribution trailers.
- Integration decision: not applicable, no code.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
