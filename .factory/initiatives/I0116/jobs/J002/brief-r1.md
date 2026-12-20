# Job brief

## Identity and authorization

- Job ID and brief revision: I0116 J002, r1
- Source issue or request: `.factory/initiatives/I0116/plan.md`, J002; the operator's "luego ataca 116" (2026-12-20), after I0114 closed.
- Trusted authorization reference: the operator's I0116 start, recorded in the I0116 plan Decisions, and "Haz la limpieza y luego ataca 116" in conversation on 2026-12-20.
- Request mode: read-only.
- Repository and permitted side effects: `iseoane/isSWF`; the coordinator reads committed records and writes only this brief and the I0116 plan. No I0114 record is edited.
- Operation ownership: the coordinator runs the check itself (size XS, read-only); no worker or reviewer is dispatched.
- Coordinator-assigned ID; do not reuse it: I0116-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.
- Profile path and applicable skills: coordinator; no role profile.

## Objective

- Observable outcome: every I0114 review record is listed with its recorded and computed merge risk level, and the I0114 plan's integration evidence lines are compared with the gate's last review.
- Why this work is needed: J001 added the rule after I0114 had started, with a cutoff that exempts earlier records; this check shows whether any I0114 record falls below its computed level.
- Size: XS, read-only check of committed review records.

## Scope and acceptance

- Impact map: XS is exempt.
- Quality inventory: XS is exempt.
- Included paths or behavior: `.factory/initiatives/I0114/jobs/*/V*.md` and the `merge risk:` lines of `.factory/initiatives/I0114/plan.md`, read at main.
- Explicit exclusions: no code change and no edit of any I0114 record.
- Acceptance criteria: the plan's J002 acceptance.
- Checks and expected evidence: the J001 weighted mean recomputed per record (weights Impact 2, Verification 2, Rollback cost 1.5, Alignment 1, Error detection 1 when graded), `parseTimestamp` against the cutoff 2026-12-20T13:45:00Z, and `lastReview` from `tools/isswf-merge-risk-core.mjs` per job; results in the plan's J002 Evidence.
- Selected methods and required evidence: none selected.
- Methodology considered:
  - isswf-writing: not selected: evidence lines only.
  - isswf-interview: not selected: the acceptance is written in the plan (Decisions 2026-12-20).
  - researcher: not selected: six records and one plan, read directly.
  - planner: not selected: one read-only check.
  - design principles: not selected: the trigger does not apply.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the computation reuses the J001 rule's weights and cutoff and the gate's own `lastReview`.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: not selected: no code change.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or access changes.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: no review patch.
- Required engineering references and application evidence: `.agents/skills/isswf-pr/references/risk-assessment.md` → the weights and cutoffs applied in the check.
- Required-resource consumption evidence: none; no child attempt.

## Independent review

- Required: no. Read-only, no code change; the evidence lines in the plan are reproducible from the committed records.
- Criteria: none.
- Constraints: none.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): d7ca74735274a5ca1cc2f90363cd51205d02bbd9
- Target codebase base (full Git SHA): the same commit.
- Referenced input paths: `.factory/initiatives/I0114/plan.md`, `.factory/initiatives/I0114/jobs/J002/V001.md`, `V002.md`, `.factory/initiatives/I0114/jobs/J003/V001.md` to `V004.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0116/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-record-check-core.mjs:626-673`, `tools/isswf-merge-risk-core.mjs:26-33`.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001 (completed) and the close of I0114 (closed at 804d9991).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: the primary checkout on main, records only.
- The coordinator owns the plan and this brief revision.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none; coordinator check.
- Checkpoint cadence or stopping point: the plan's J002 Evidence.
- Delivery destination: `main`, records only.
- Finite cumulative actor/correction-call and cost limits: no model call.
- Integration decision: records-only commit on main.
