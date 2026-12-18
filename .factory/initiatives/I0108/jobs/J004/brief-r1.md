# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J004, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J004 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j004` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J004-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `record-check` refuses, with a named code, a new diagnostician attempt record that lacks a filled reproduction or causal-evidence field, and a new researcher attempt record that lacks a filled reading map; complete records pass; the attempt template and `isswf-record-new` give those roles the fields; en/es docs; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found that the diagnostician's and researcher's required results are only prose in their role profiles (`.agents/roles/diagnostician.md:19`, `.agents/roles/researcher.md:23`), so nothing checks that a record carries them.
- Objective (plan): `record-check` verifies the required result sections of diagnostician attempts (reproduction, causal evidence) and researcher reports (reading map)
- Size: S, record-check sections and tests.

## Scope and acceptance

- Included: `tools/isswf-record-check-core.mjs` (a role-dependent field rule beside `fieldViolations`, applied to new A records only, like the other new-record rules), `.factory/templates/attempt.md` (role-specific labels under `## Technical result`, marked for which role), `tools/isswf-record-new.mjs` (only if the fields must be written for the role, or `diagnostician` must become a valid attempt role), their tests (`tests/isswf-record-check.mjs`, `tests/isswf-record-new*.mjs`), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that describe record-check codes.
- Explicit exclusions: other I0108 jobs; committed records are not rewritten and keep passing (the rule applies to new records); research artifacts outside `A<nnn>.md` (`research-report.md` and similar) are not checked; persisted keys and record names stay unchanged; no change to grants or authority; the content of a reading map or causal chain is a reviewer judgment, the check only requires a filled field.
- Acceptance criteria:
  1. A new attempt record whose role (as `parseRole` reads it, `tools/isswf-snapshot-core.mjs:125-133`) is `diagnostician` and that lacks a filled reproduction field, or a filled causal-evidence field, fails `record-check` with a named code naming the field.
  2. A new attempt record whose role is `researcher` and that lacks a filled reading map fails with a named code.
  3. Complete diagnostician and researcher records pass; worker, planner and coordinator records are unaffected; committed records (not new) are unaffected.
  4. A field left with template placeholder text counts as unfilled.
  5. The attempt template carries the labels, and the test that checks template labels against the required fields (`tests/isswf-record-check.mjs:144`) covers them.
  6. en/es docs updated; CRLF records parse the same.
- Impact map (at base 8bce786c419223078455d3171390a3622b45abac):
  - Consumers of the change: `tools/isswf-record-check-core.mjs:486` (`checkRecord` assembles the violations per record kind and `newRecord`), `tools/isswf-record-check.mjs` (CLI), the plan commit guard (`tools/isswf-plan-commit-guard-core.mjs` `recordViolations`, which runs the record check on attempt records a commit adds), `tools/isswf-integrate.mjs` (record check at integration).
  - Existing guards and checks: `REQUIRED_FIELDS` and `fieldViolations` (`tools/isswf-record-check-core.mjs:90-101`), the template-label test (`tests/isswf-record-check.mjs:144`).
  - Reusable helpers and contracts: `parseRole` (`tools/isswf-snapshot-core.mjs:116-133`, the identity lines decide the role; a diagnostician runs as the worker agent), `isUnfilledReview`-style template-text detection (`tools/isswf-record-check-core.mjs:127-135`), `isswf-record-new` roles (`tools/isswf-record-new.mjs:20,130,152`).
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-new.mjs`, `tests/isswf-record-new-create.mjs`, `tests/isswf-verify-records.mjs`.
  - Role contracts: `.agents/roles/diagnostician.md:9-19` (reproduction, causal evidence), `.agents/roles/researcher.md:23` (ordered reading map).
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: record-check has focused tests per rule; missing: role-dependent fields (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse `parseRole` and the existing field matcher rather than a second role parser or label matcher.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "record-check required fields role".
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-new.mjs .`, `node tests/isswf-record-new-create.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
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
- Target codebase base (full Git SHA): 8bce786c419223078455d3171390a3622b45abac
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J007.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j004`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J004/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
