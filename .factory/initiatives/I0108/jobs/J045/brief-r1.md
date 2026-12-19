# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J045, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J045 and Decisions of 2026-12-19 (operator: "Arregla todos!").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j045` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J045-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: the record check splits each check entry even after an unbalanced bracket, review recording reads CRLF reports like LF ones, report extraction never misreads a quoted heading, a repeated review preparation into the same output directory does not collide, and two cosmetic defects are corrected.
- Why this work is needed: these findings were resolved without a code change in earlier I0108 reviews (J039 V001 F1, J015 V001 F2, J025 V001 F1 and F2, J038 V001 S1, J015 V002 F3, J043 V002 I2); the operator asked on 2026-12-19 to fix them all.
- Objective (plan): The record check, review recording and review preparation handle the edge cases and cosmetics their reviews left open
- Size: S, small fixes in four tools and two docs.

## Scope and acceptance

- Included (lines at the target base; confirm them before editing):
  - J039 F1: `splitEntries` in `tools/isswf-record-check-core.mjs` (line 377) counts parentheses and backticks without checking balance; after an unclosed `(` or a lone backtick no later "; " splits, so `node a exit 0 (flaky; node b exit 0 at <sha>` becomes one entry and `check-without-commit` passes for `node a`. When a line ends with depth > 0 or an open backtick, fall back to the plain `;\s+` split.
  - J015 F2 and J025 F2: `insertFloorLine` and `keepFloorLine` in `tools/isswf-record-new-core.mjs` (lines 329-341) match `## Merge risk` and `- Impact:` exactly, so a CRLF reviewer report throws `template-field-missing`; `extractReport` (line 211) and `readReportFile` in `tools/isswf-record-new.mjs` (line 220) are the read path. Normalize CRLF to LF once on the read path so every later match sees LF; the written record is LF.
  - J025 F1: `extractReport` with `QUOTED_PREFIX` (line 186): a blockquote with text before the report heading, or an unclosed quote mark ending in the heading, must be either skipped as quoted or refused with a named code, never taken as the report; pin the chosen behavior with a test.
  - J038 S1: `runReplays` in `tools/isswf-review-prepare.mjs` (lines 144-206) returns `elapsedMs` and run timings that differ between preparations, so a second preparation of the same candidate into the same `--out` can be refused by the write-once handoff file (`writeOnce` in `tools/isswf-handoff.mjs`). Keep timing data out of the bytes compared for identity (for example in the prepare result only, or in a separate file not written once), without dropping the replay evidence the reviewer reads.
  - J015 F3: the JSDoc of `riskFloors` in `tools/isswf-risk-floor-core.mjs` (line 47): "names `checks`" becomes "names, `checks`".
  - J043 I2: the docs span ``RED <sha> GREEN <sha> `<command>` `` in `docs/en/operations.md` and `docs/es/operations.md` (line 48) keeps a trailing space when rendered; write it so the rendered text has none (for example a double-backtick span padded on both sides or a fenced line), same in both languages.
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-new-review.mjs` (or the record-new test that covers review recording), `tests/isswf-review-prepare.mjs`; `tooling/quality/test-budgets.json` and `.factory/verification.json` if counts or covers change.
- Explicit exclusions: no other rule changes in the record check; no change to the review template, dispatch or integration; other I0108 jobs (J046 covers the worktree, merge-risk gate, handoff Codegraph and guard tests).
- Acceptance criteria:
  1. A checks line with an unbalanced bracket or backtick still yields one entry per "; " piece, and an entry without a commit is refused by `check-without-commit`.
  2. Recording a review from a CRLF report succeeds exactly as from the same report in LF, including the merge-risk floor line and aggregate verdict.
  3. A quoted heading (text before it inside a blockquote, or an unclosed quote mark before it) is never extracted as the report.
  4. Two preparations of the same candidate into the same output directory with at least one replayed pair both succeed and the reviewer still sees the replay outcomes.
  5. The JSDoc and en/es docs span are corrected.
  6. Linux and Windows paths keep working; focused tests without model calls.
- Impact map (at base 701fa57e82d9523f020d925db43b41fe5701b9b8):
  - Consumers of the change: `checkViolations` and `reportedChecks` in the record check core; `writeReviewFromReport` in `tools/isswf-record-new.mjs` (used by `isswf-review-prepare record`); `prepareReview` and the handoff writer.
  - Existing guards and checks: `check-without-commit`, `template-field-missing`, `handoff-exists`; keep them refusing what they refuse today apart from the fixed cases.
  - Reusable helpers and contracts: `writeOnce`, `extractReport`, `splitEntries`.
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-new-review.mjs`, `tests/isswf-review-prepare.mjs`, `tests/review-checks.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the edge cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: normalize CRLF in one place.
- Reading map: the paths of the impact map; Engram project `isswf`, search "review-prepare replays only pairs".
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-new-review.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/review-checks.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es docs span.
  - isswf-interview: not selected: the findings and their recommended fixes are recorded in the reviews; the operator asked to fix them.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: independent small fixes.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the existing refusals stay as negative controls.
  - isswf-debug: not selected: causes are known from the reviews.
  - isswf-tdd: selected: each behavioral fix has a cheap local failing test first; the JSDoc and docs edits need no pair.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 701fa57e82d9523f020d925db43b41fe5701b9b8
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J044 closed.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j045`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J045/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
