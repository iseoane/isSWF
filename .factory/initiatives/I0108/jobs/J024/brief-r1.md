# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J024, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J024 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j024` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J024-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: no paragraph of the coordinator `SKILL.md` or its `references/*.md` exceeds 1,400 characters; each long paragraph becomes short separate rules (bullets or short paragraphs) with the same meaning; a focused test fails when a paragraph of those files exceeds 1,400 characters; the retrospective answer-recording protocol is in `references/closing.md` (at this base it already is: confirm it and change nothing there beyond splitting).
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found the coordinator's governance text dense enough that rules are missed; at this base fourteen paragraphs exceed 1,400 characters (the plan counted seven when it was written).
- Objective (plan): Coordinator governance paragraphs over 1,400 characters become short separate rules without changing meaning, and the retrospective answer-recording protocol moves to `references/closing.md`
- Size: S, phrasing only in coordinator resources.

## Scope and acceptance

- Included: `.agents/skills/isswf-coordinator/SKILL.md` and `.agents/skills/isswf-coordinator/references/*.md`, splitting only the paragraphs over 1,400 characters; a length check, either cases in `tests/coordinator-split.mjs` or a new focused test registered as existing tests are (`.factory/verification.json`, the quality runner, Knip entries, the package list in `tools/factory-package.mjs` and `tests/release-package.mjs` only if tests are packaged); `tooling/quality/test-budgets.json` if a spawn count changes.
- Paragraphs over 1,400 characters at base a89d6a7fc75feea767fc2974bd08aaed96d183e9 (file, first line, characters): `SKILL.md` 18 (1418), 34 (2080), 85 (2983); `references/brief.md` 17 (4581); `references/closing.md` 9 (3747); `references/dispatch.md` 37 (1638); `references/integration.md` 15 (1511); `references/records.md` 11 (2361), 26 (2211), 34 (1606); `references/review-dispatch.md` 7 (2188), 18 (4942), 22 (1533); `references/version-advisory.md` 7 (2040). A paragraph is a run of non-blank lines; a list item with its continuation lines counts as one paragraph when it is separated by blank lines.
- Explicit exclusions: no rule is added, removed, weakened or strengthened; no link target, anchor used by another file, quoted phrase pinned by `tests/coordinator-split.mjs` or other tests, or command changes; no other skill, role profile or docs page changes; other I0108 jobs.
- Acceptance criteria:
  1. Every paragraph of the coordinator `SKILL.md` and `references/*.md` is at most 1,400 characters.
  2. Every rule in the split text keeps its meaning, condition and exceptions. The attempt record maps each old paragraph (file and line at base) to its new lines, so a reviewer can compare old and new text.
  3. A focused test fails at the base (RED) and passes after the split (GREEN), naming the file, line and length of each paragraph that is too long.
  4. Anchors and links into these files from other files still resolve, `node tooling/quality/check-docs.mjs` passes, and `node tests/coordinator-split.mjs .` passes.
  5. The retrospective answer-recording protocol is in `references/closing.md`, and the record says it was already there at this base.
- Impact map (at base a89d6a7fc75feea767fc2974bd08aaed96d183e9):
  - Consumers of the change: the coordinator (Claude and Pi load `SKILL.md` and its references); `tests/coordinator-split.mjs` (pins phrases and the pre-split fixture); `tooling/quality/check-docs.mjs` (links and anchors).
  - Existing guards and checks: `tests/coordinator-split.mjs` (phrase pins around line 122, the backtick strip around line 154), check-docs.
  - Tests: `tests/coordinator-split.mjs`, `tests/host-portability.mjs` if it reads these files.
- Quality inventory:
  - Lint: not applicable to Markdown, beyond check-docs.
  - Tests: phrase pins exist; missing: a paragraph length check (this job).
  - Build: no build step.
  - Dead code: not applicable.
  - Duplicated logic: do not repeat a rule in two places when splitting; keep each rule once.
- Reading map (lines at the target base; confirm them before editing): the listed paragraphs; `.agents/skills/isswf-writing/SKILL.md` and its agent-instruction reference; `tests/coordinator-split.mjs`; Engram project `isswf`, search "coordinator paragraph length".
- Checks and expected evidence: `node tests/coordinator-split.mjs .`, the new test if one is added (name its exact command in the attempt record), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the change rewrites agent instructions; apply its agent-instruction guidance (one rule per item, condition before action) without changing meaning.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: the paragraphs are listed above.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: the length test is the only executable check.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the length test has an honest RED at the base; the wording itself has no RED, which the record states.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: no rule changes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/comments.md` (for the test), `.agents/roles/references/code-quality.md` (for the test).

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above, including a paragraph-by-paragraph comparison of old and new text for unchanged meaning; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a89d6a7fc75feea767fc2974bd08aaed96d183e9
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J016.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j024`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J024/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
