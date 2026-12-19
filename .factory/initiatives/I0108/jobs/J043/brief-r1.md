# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J043, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J043 and Decisions of 2026-12-19 (operator chose "Añadir los 2 jobs").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j043` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J043-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: a new worker attempt record whose brief selects isswf-tdd and whose `Required red/green commit pairs` field holds no pair line is refused by the record check, naming file, field and brief, unless the field states why there is no pair; the reviewer then always has the pairs to replay or a stated reason.
- Why this work is needed: during I0108 (plan Decisions, 2026-12-19) an empty pairs field meant the review handoff replayed nothing and the coordinator had to notice; the rule can be checked mechanically from the brief and the record.
- Objective (plan): An attempt record whose brief selects isswf-tdd and whose red/green pairs field is empty is refused when written, instead of leaving the reviewer with nothing to replay
- Size: S, one record-check rule.

## Scope and acceptance

- Included:
  - `tools/isswf-record-check-core.mjs`: a rule for new attempt records (`newRecord === true`, name `A…`) when `selectedMethods(brief)` includes `isswf-tdd`: the field `Required red/green commit pairs (...)` must hold at least one pair line in the form the handoff replays, or a stated reason (for example `none: <reason>` such as coverage-only tests, a records-only correction or no behavior change); empty or placeholder is refused with a distinct code (for example `tdd-pairs-missing`). Reuse the pair parser the handoff and review checks already use (`tools/isswf-review-checks-core.mjs` or `tools/isswf-handoff-core.mjs`); do not write a second one. Records whose role is not a worker (a coordinator correction or merge record) are covered by the stated-reason form, not exempted silently; state the choice;
  - `.factory/templates/attempt.md`: the rule's one line in the "Rules the record check enforces" list (the template-rules test requires it) and, if needed, the reason form in the field's label text without renaming the label;
  - `docs/en/operations.md` and `docs/es/operations.md` where the record check rules are described; `tooling/quality/test-budgets.json` and `.factory/verification.json` if counts or covers change.
- Explicit exclusions: records predating the rule are not refused (the rule runs only for new records); no change to the handoff replay itself; no change to briefs that do not select isswf-tdd; other I0108 jobs.
- Acceptance criteria:
  1. A new attempt record with an isswf-tdd brief and an empty or placeholder pairs field is refused with the new code, naming file, field and brief.
  2. The same record with one valid pair line, or with a stated reason, is accepted.
  3. A brief that does not select isswf-tdd leaves the field unread.
  4. An existing record (not new) is not refused.
  5. The attempt template states the rule; en/es docs match.
  6. Focused tests without model calls.
- Impact map (at base 1c6475800c63121b6c7fd7ca6da7944992463d2b):
  - Consumers of the change: `checkRecord` in `tools/isswf-record-check-core.mjs` (line 649) and its callers (`tools/isswf-record-check.mjs`, the plan commit guard, `isswf-review-prepare record` for reviews only), `selectedMethods` (line 179).
  - Existing guards and checks: `applicationViolations` (line 210), the template rules list checked by `tests/isswf-record-templates.mjs`, `withRuleHints`.
  - Reusable helpers and contracts: `selectedMethods`, `fieldLines` (line 120), the existing pair parser.
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`, `tests/isswf-plan-commit-guard.mjs` if it writes attempt fixtures with a TDD brief.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: no rule covers an empty pairs field today; this job adds it.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: one pair parser.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "red/green pairs".
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tests/isswf-plan-commit-guard.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: one template rule line and en/es docs.
  - isswf-interview: not selected: the operator added this acceptance, recorded in the plan Decisions of 2026-12-19.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one rule in one core.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the non-TDD brief and the existing record are negative controls.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the refusal has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: the handoff is unchanged.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 1c6475800c63121b6c7fd7ca6da7944992463d2b
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J036 closed.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j043`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J043/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
