# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J014, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J014 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j014` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` with the per-call override Opus medium (size M, operator decision of 2026-12-18 in the plan Decisions) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J014-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: every new review record carries a `## Merge risk` section in which the independent reviewer grades Impact, Verification, Rollback cost and Alignment (and Error detection where the project has runtime telemetry, otherwise `N/A`) with evidence, and states an overall `low`, `medium` or `high` level computed with one stated weighting and thresholds; the rubric extends `.agents/skills/isswf-pr/references/risk-assessment.md` instead of adding a second one; `isswf-record-check` refuses a new review record without a filled level; existing records are not rewritten; en/es docs; focused tests.
- Why this work is needed: the risk that decides whether a job merges under the standing permission is today the coordinator's own unrecorded judgment (plan Decisions, 2026-12-18, the merge-risk entry); J015 and J016 need a reviewed, recorded level to read.
- Objective (plan): The independent reviewer records a Merge risk section with an adapted rubric and an overall low, medium or high level
- Size: M, reviewer methodology, review template and record-check.

## Scope and acceptance

- Included: `.agents/skills/isswf-pr/references/risk-assessment.md` (a merge-risk section: the dimensions, their grades, the weighting and thresholds, stated once), `.agents/roles/references/review.md` (where the reviewer fills Merge risk, pointing to that rubric), `.factory/templates/review.md` (a `## Merge risk` section with one line per dimension and an `Overall level:` line, placed before `## Aggregate`), `tools/isswf-record-check-core.mjs` (a refusal for a new review record whose overall level is missing, still the template text, or not one of `low`, `medium`, `high`), `tools/isswf-review-prepare.mjs` only if its record step or template copy needs it, `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`, `tests/isswf-review-prepare.mjs` if its fixtures need the section, `docs/en/operations.md` and `docs/es/operations.md` (where review records and record-check rules are described), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs (no mechanical floors in the handoff: J015; no integration gate: J016; no measurement: J017); no change to `.agents/roles/reviewer.md` (the role profile is a person-only path); no rewrite of existing review records; no change to the Standards, Spec or aggregate verdict rules; no change to persisted keys or record names.
- Acceptance criteria:
  1. The rubric is one section of `risk-assessment.md`: each dimension graded `low`, `medium` or `high` (Error detection may be `N/A` with a reason), each with a one-line evidence requirement; the weights Impact 2, Verification 2, Rollback cost 1.5, Alignment 1, Error detection 1 (left out when `N/A`); grades count 1, 2 and 3; the weighted mean gives the overall level: `low` below 1.5, `medium` below 2.25, `high` from 2.25. The reviewer may raise the overall level above the computed one with a stated reason, never lower it; the existing rule "do not average unrelated risks into a lower overall label" stays true because a raise is always allowed and the computed level is a floor. The sentence about numerical scores is reconciled with this mapping (grades are the reviewer's judgment, the numbers only combine them).
  2. `review.md` tells the reviewer to fill `## Merge risk` in every round, with evidence from the candidate, and links the rubric; it does not copy the weights.
  3. The review template has the `## Merge risk` section; `isswf-record-check` refuses a new review record (one not present at the base, using the same new-record boundary the existing review rules use) whose `Overall level:` is missing, empty, the template text, or another word, with a named code and a message that names the field; a record that existed at the base is not refused.
  4. `tests/isswf-record-templates.mjs` keeps every enforced rule stated in its template; focused tests cover the refusal, the passing case, the existing-record case and each invalid value, without model calls; Windows line endings (CRLF) in a record are read as today.
  5. en/es docs describe the section and the new refusal with the same meaning.
- Impact map (at base d78103004a6a0cdd0f57704d76aa544b92046302):
  - Consumers of the change: every reviewer dispatch (the reviewer fills the template), `tools/isswf-review-prepare.mjs` (`record` validates the filled report through record-check), `tools/isswf-record-check.mjs`, the plan commit guard that runs record-check on committed records, later J015/J016 (not in this job).
  - Existing guards and checks: review rules in `tools/isswf-record-check-core.mjs` (verdict lines about 212-228, `reviewLines` about 259, defect classes about 274-289, the new-record boundary they use), the template-rule test `tests/isswf-record-templates.mjs`.
  - Reusable helpers and contracts: `reviewLines`, the field-label matching used for `Aggregate verdict`, the template-label lists (about line 90).
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`, `tests/isswf-review-prepare.mjs`, `tests/coordinator-split.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: record-check and template tests cover today's review rules; missing: the merge-risk level (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: one rubric (extend `risk-assessment.md`), one field reader (reuse `reviewLines` and the existing label matching).
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `.agents/roles/references/review.md` sections "Findings and outcome" and "Risk-based probes"; the plan Decisions entry of 2026-12-18 on merge risk (Warp rubric: Alignment, Impact x2, Verification x2, Rollback cost x1.5, Error detection; weighted mean, low < 1.5, medium < 2.25, high >= 2.25); Engram project `isswf`, search "merge risk".
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/coordinator-split.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the rubric and the reviewer guidance are agent-facing instructions that must be unambiguous and stated once.
  - isswf-interview: not selected: the operator accepted this acceptance text and the rubric source, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: the rubric source was evaluated and recorded in the plan Decisions.
  - planner: not selected: the plan already splits the chain into J013-J017.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the refusal needs negative controls (existing records, each invalid value) and the template-rule test must stay true.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the record-check refusal has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the level is recorded only; no gate reads it in this job (J016 does).
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-writing/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d78103004a6a0cdd0f57704d76aa544b92046302
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J013.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j014`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J014/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: `opus` medium (size M), through the task's `Override: model=opus effort=medium` line.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
