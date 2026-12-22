# Job brief

## Identity and authorization

- Job ID and brief revision: I0111 J001, r1
- Source issue or request: `.factory/initiatives/I0111/plan.md`, J001; the operator's "coordinador 122 y luego la 111, y finalizamos con retro de ambas ¿ok? tienes todo aprobado para las 3 acciones." (2026-12-21).
- Trusted authorization reference: the I0111 plan Decisions of 2026-12-22, which record that start.
- Request mode: read-only.
- Repository and permitted side effects: `iseoane/isSWF`; the coordinator reads committed records, Git history and CI runs, and writes only this brief, the report and the I0111 plan. No reviewed record, setup line or ledger entry is edited.
- Operation ownership: the coordinator measures and writes the report itself (size S, read-only over the project); no worker or reviewer is dispatched.
- Coordinator-assigned ID; do not reuse it: I0111-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.
- Profile path and applicable skills: coordinator; no role profile.

## Objective

- Observable outcome: a report that compares the merge risk level of every job integrated in observe mode with the misses found afterwards, and recommends enforcing the merge risk gate or observing longer.
- Why this work is needed: the gate (I0108 J016) only observes; whether `low` is safe enough to merge without an operator decision has not been measured.
- Size: S, measurement over existing records.

## Scope and acceptance

- Impact map: no code, contract or document changes: only records are written.
- Quality inventory: not applicable: no code changes.
- Included paths or behavior: the last review of each completed job of I0113 to I0122, `isswf-misses` ledger and detection, the CI runs of their pull requests, and the reverts and fixes on `main` since 2026-12-18.
- Explicit exclusions: no gate mode change, no eval-builder or other billed call, no model dispatch, no edit of an earlier record.
- Acceptance criteria: the plan's J001 acceptance.
- Checks and expected evidence: the levels read with `lastReview` of `tools/isswf-merge-risk-core.mjs`; each proposed later fix judged by the blame of the lines it replaced; the sample size and its uncertainty stated in the report.
- Selected methods and required evidence: isswf-writing and verification principles: the report leads with the recommendation, and names the evidence of each miss.
- Methodology considered:
  - isswf-writing: selected: the report is a document for the operator (`references/human-documents.md`).
  - isswf-interview: not selected: the plan states what the report compares, what it names and what it recommends, so nothing is left to infer.
  - researcher: not selected: the records and Git history are read directly.
  - planner: not selected: one measurement.
  - design principles: not selected: the trigger does not apply.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: acceptance needs evidence beyond existing tests, so each proposed miss is judged against the code it replaced.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: not selected: no code change.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or access changes.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: no review patch.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the judgement of each proposed miss in the report.
- Required-resource consumption evidence: none; no child attempt.

## Independent review

- Required: no. Read-only, no code change; every number can be reproduced from the committed records, and the gate mode stays the operator's decision.
- Criteria: none.
- Constraints: none.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 10dff2a59a8a667df7cb5d44d22d22656492162b
- Referenced input paths: `.factory/initiatives/I0111/plan.md`, the `V*.md` records and plans of I0113 to I0122, `.factory/initiatives/I0121/ci-misses.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0111/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-merge-risk-core.mjs` and the merge risk gate section of `docs/en/operations.md`.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: the merge of I0122, whose jobs are part of the sample.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: the primary checkout on main, records only.
- The coordinator owns the plan and this brief revision.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none; coordinator check.
- Checkpoint cadence or stopping point: `report.md` beside this brief and the plan's J001 Evidence.
- Delivery destination: `main`, records only.
- Finite cumulative actor/correction-call and cost limits: no model call.
- Integration decision: records-only commit on main.
