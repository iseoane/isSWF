# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J010, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J010 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j010` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J010-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: For a brief that selects methods or lists required engineering references, `record-check` refuses a new attempt record whose `Method application report` or `Required-reference application map` is empty or leaves a selected resource without an outcome, and a new review record whose `Selected-method evidence assessment` is empty, each with a named code; existing records are swept and the count of those the rule would refuse is reported; en/es docs; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found the application fields often left empty or generic, so whether a selected method or reference was applied is never stated per resource.
- Objective (plan): `record-check` refuses attempt and review records whose method and reference application fields are empty, so application is always stated per selected resource
- Size: S, record-check fields and tests.

## Scope and acceptance

- Included: `tools/isswf-record-check-core.mjs` (a rule for new A and V records that reads the cited brief, as `memoryViolations` does), the templates only if a label or its guidance must name the rule, their tests (`tests/isswf-record-check.mjs`, and `tests/isswf-verify-records.mjs` if the integration path needs a case), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that describe record-check codes.
- Explicit exclusions: other I0108 jobs; committed records are not rewritten and keep passing (the rule applies to new records; the sweep only counts); persisted keys and record names stay unchanged; no change to grants or authority; whether an application is real is a reviewer judgment, the check only requires each selected resource to be named with an outcome.
- Selected resources (how the brief states them; confirm against committed briefs before choosing): current briefs mark methods as `<resource>: selected: ...` under `Methodology considered`, and list references under `Required engineering references:` (template label `Required engineering references and application evidence:`, `.factory/templates/job-brief.md:32`); some older briefs use `Selected methods and required evidence:` (`.factory/templates/job-brief.md:30`). Read the selected methods from whichever the brief has; a brief with none selected and no references is not judged. Match a resource in the record by its name or its path's file name, case-insensitive.
- Acceptance criteria:
  1. A new attempt record whose cited brief selects a method and whose `Method application report` is empty, a placeholder, or names no outcome for one selected method, fails with a named code naming the method.
  2. A new attempt record whose cited brief lists required references and whose `Required-reference application map` is empty, a placeholder, or omits one listed reference, fails with a named code naming the reference.
  3. A new review record whose cited brief selects a method and whose `Selected-method evidence assessment` is empty or a placeholder fails with a named code.
  4. Each accepted entry names the resource with an outcome: applied or observed in candidate with a path, line or commit; or not applicable / not applied with a reason. Nested bullets under the label count.
  5. Complete records pass; a brief that selects nothing and lists no references is not judged; records present at the base are unaffected; CRLF parses the same.
  6. The attempt reports a sweep: how many committed A and V records the rule would refuse if they were new (count only, by initiative if cheap).
  7. en/es docs updated.
- Impact map (at base d6eda402bf5b96990bbf15c9a64dae770c782c52):
  - Consumers of the change: `tools/isswf-record-check-core.mjs:503-507` (`checkRecord`; the brief text arrives as `brief`), `tools/isswf-record-check.mjs` (CLI, resolves the cited brief), the plan commit guard `recordViolations` (runs the record check on records a commit adds), `tools/isswf-integrate.mjs` (record check at integration).
  - Existing guards and checks: `memoryViolations` (`tools/isswf-record-check-core.mjs:130-137`, the model for a brief-driven rule with `filledValue`), `fieldViolations` and `REQUIRED_FIELDS` (`:90-101`), J004's `role-field-unfilled` rule (same file, the newest field rule).
  - Reusable helpers and contracts: `filledValue` and the placeholder detection in the same file; `.factory/templates/attempt.md:28,31` and `.factory/templates/review.md:35,38` (labels); `.agents/roles/references/review.md:66` (reference outcomes).
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-verify-records.mjs`, `tests/isswf-record-templates.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: record-check has focused tests per rule; missing: application fields per selected resource (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse the brief-line and filled-value helpers of `memoryViolations` and the J004 field matcher rather than a second parser.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "method application report empty".
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-verify-records.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change is a short note on the new codes in existing guides.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one job in one module.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: trigger does not apply.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each criterion has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d6eda402bf5b96990bbf15c9a64dae770c782c52
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J004.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j010`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J010/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
