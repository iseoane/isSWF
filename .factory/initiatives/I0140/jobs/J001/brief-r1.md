# Job brief

## Identity and authorization

- Job ID and brief revision: I0140 J001, r1
- Source issue or request: `.factory/initiatives/I0140/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-28, which start I0140.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Records of I0140 on `main`. No model call.
- Operation ownership: coordinator inline. No dispatch.
- Profile path and applicable skills: `.agents/roles/worker.md`; none.
- Coordinator-assigned ID; do not reuse it: I0140-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

- Observable outcome: `.factory/initiatives/I0140/results.md` says whether the recorded runs confirm, correct or cannot test the first table, and how many jobs a later look needs.
- Why this work is needed: the approved first table rests on comparisons of one to nine jobs.
- Size: S.
- Indicative time: unknown; no source was read for it.

## Scope and acceptance

- Impact map:
  - `.factory/initiatives/I0140/results.md`: the only product. J002 reads the table from it and J003 the minimum number of jobs.
  - `tools/isswf-ledger-core.mjs`: `buildLedger` already reads the size, the attempts and the failed reviews of each job. It does not change here; J003 can extend it.
  - No code, guide or instruction changes, so there are no consumers.
- Included paths or behavior: every job of `.factory/initiatives/` that has an attempt and a review `V001`, read from `main` at the base.
- Explicit exclusions: a model call; a change to a record of another job; the choice of the reviewer model, which these records cannot judge.
- Other projects: nothing is packaged.

- Counting rules, fixed before any count:
  1. One job is one case. Its result is the aggregate verdict of `V001`: `pass`, `fail` or `inconclusive`. Inconclusive ones are shown and left out of the rates.
  2. The author is that of the last attempt before `V001`: the worker, when the attempt names a requested model, or the coordinator, when it names no dispatch. A job with attempts of several models before `V001` is shown apart.
  3. The group is the requested model and effort of the author, the size of the brief or, without one, of the plan, and the requested model and effort of the reviewer. An observed model that differs from the requested one replaces it.
  4. A job whose size, model or verdict cannot be read is counted as unreadable and listed. It is never guessed.
  5. The count of I0108 to I0134 must give 130 first reviews and 37 failed, 29 of workers and 8 of the coordinator, as the retrospective of 2026-12-26 found, or the result explains each difference.
- Decision rule, fixed before any count:
  1. Two groups are compared only when they have the same size and the same reviewer model, and each has at least 10 jobs with a verdict.
  2. A group is better when its share of passed first reviews is at least 20 points higher and a two-sided Fisher exact test gives p below 0.10. With several comparisons this is a sign and not a proof, and the result says so.
  3. If a better group contradicts the first table, the table is corrected. If a cheaper group is not worse with at least 20 jobs in each, the result proposes it as a trial and the table stays.
  4. If no pair can be compared, the approved table stays as an opinion of the operator, and the result says that the records do not support it or contradict it.
  5. The minimum number of jobs for J003 comes from the sizes of the groups that this count finds and not from their rates.

- Acceptance criteria:
  1. These rules are committed before any result is computed.
  2. Each job counts by the model and effort of its recorded run, and work of the coordinator is separate.
  3. The count agrees with the retrospective of 2026-12-26 or explains the difference.
  4. The result says which earlier comparisons of the plan it supports, contradicts or cannot test.
  5. The result states how many jobs each group has, what else changed between groups, and what the records cannot show.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: not applicable, no code.
  - Tests: a sample of ten jobs is read by hand and compared with the count.
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: the size and the verdict come from the existing functions of the tools.
- Selected methods and required evidence: none.
- Methodology considered:
  - isswf-writing: not selected: only records are written.
  - isswf-interview: not selected: the operator approved the proposal and its table (Decisions 2026-12-28).
  - researcher: not selected: the data are records of this repository and the count is a script.
  - planner: not selected: the plan already has its three jobs.
  - design principles: not selected: no data shape or boundary changes.
  - execution principles: not selected: no operation is retried automatically.
  - verification principles: not selected: no defect; the hand-read sample checks the count.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: not selected: no code.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no access changes.
  - isswf-performance: not selected: no speed is measured.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: no review is prepared.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: None.

## Independent review

- Required: no: the job changes no product file, and the operator sees the result.
- Criteria: not applicable.
- Constraints: not applicable.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 388d7bd7c79eb15b15fe401d9b8bf15837e42605
- Referenced input paths: `.factory/initiatives/I0140/plan.md`, `.factory/retrospectives/2026-12-26-first-reviews-i0108-i0134.md`
- Grounding or prior evidence: a quick count of 2026-12-28 found many more `sonnet` medium runs than others and undercounted the failed ones, so its rates are not used.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, for I0140 records only.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator does it inline.
- Checkpoint cadence or stopping point: this brief, then the result.
- Delivery destination: `main`, records only.
- Finite cumulative actor/correction-call and cost limits: no call.
- Commit policy: commits with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
