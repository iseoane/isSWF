# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J013, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J013 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Tienes todos aprobados", the separate approval for J013 and J016, which touch or read `REVIEW.md`), and ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j013` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J013-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: one shared core reads the paths that always need a person from `REVIEW.md` "Always needs a person" as a glob list and returns which changed paths match, in POSIX and Windows path forms; the two current readers (`sensitiveGlobs` in `tools/isswf-flow-core.mjs` and the brief note in `tools/isswf-dispatch-guard-core.mjs`) use it instead of their own copies; a test fails when a bullet of that section names no glob and is not a declared non-path item, so the prose list and the globs cannot drift; en/es docs; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18, merge risk chain J013-J017) needs a machine-readable person-only list that later jobs (J015 floors, J016 gate) match a diff against; today two modules parse the same section with two copies of a glob regular expression that already differ (a trailing `/` is handled only in the flow core).
- Objective (plan): The paths that always need a person are a machine-readable glob list that tools can match a diff against
- Size: S, one machine-readable list and its reader.

## Scope and acceptance

- Included: a new shared core (for example `tools/isswf-person-paths-core.mjs`, no Node imports) exporting the glob list read from a `REVIEW.md` text and a matcher over changed paths; `tools/isswf-flow-core.mjs` (`sensitiveGlobs`, its `globRegex` and `spansOf`) and `tools/isswf-dispatch-guard-core.mjs` (`briefNotes`, its `globRegex`, `backtickSpans`, `PERSON_SECTION`) switched to it with their current behavior kept; `REVIEW.md` "Always needs a person" only if a bullet must change to be machine-readable (keep its meaning; the operator approved this job touching it); a new focused test (register it in `.factory/verification.json`, the quality runner and Knip entries as existing tests are) or cases in `tests/isswf-flow.mjs` and `tests/isswf-dispatch-guard.mjs`; `docs/en/operations.md` and `docs/es/operations.md` where the person-only list is described; `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs (no risk floors, no integration gate change: J015 and J016); no change to `fullReviewPaths` in `flow.json` beyond reusing the matcher; no change to what the flow or the brief note decide for today's inputs except the trailing-`/` difference, which the shared matcher settles one way for both (state which); no change to persisted keys or record names.
- Acceptance criteria:
  1. A shared function returns the globs of the "Always needs a person" section (backticked spans of its bullets, `\` normalised to `/`, a leading `./` removed), and another returns, for a list of changed paths, each path that matches with the glob it matched; matching is case-insensitive and accepts POSIX and Windows (`\`, drive-letter-free relative) path forms; `**` crosses directories, `*` does not, a trailing `/` covers the directory.
  2. `sensitiveGlobs` and the dispatch guard's brief note use the shared functions; their existing tests pass unchanged, except where a test pins the trailing-`/` difference, which is updated and stated.
  3. A focused test reads the repository's `REVIEW.md` and fails when a bullet of "Always needs a person" carries no glob unless it is a declared non-path item (today `Grant and authority code: any change to how grants are read or enforced`); the declared non-path items live in the shared core with a one-line reason.
  4. Focused tests cover matching and non-matching paths in both path forms, the section missing, an empty section and a bullet with two globs, without model calls.
  5. en/es docs say where the machine-readable list lives and that bullets need a backticked glob, with the same meaning.
- Impact map (at base 2ea68bf6ccf0b2704cc79ad49082a6f36d9482a3):
  - Consumers of the change: `tools/isswf-flow.mjs` (calls `sensitiveGlobs` at about line 118), `tools/isswf-dispatch-guard-core.mjs` `briefNotes` (about lines 287-308), and later J015/J016 (not in this job).
  - Existing guards and checks: `sensitiveGlobs` (`tools/isswf-flow-core.mjs` lines 128-149), the person note in `briefNotes`, `PERSON_SECTION` (guard about line 253), the two `globRegex` copies (guard line 229, flow-core line 128).
  - Reusable helpers and contracts: `sectionsOf` in `tools/isswf-flow-core.mjs`; `backtickSpans` and `sectionOf` in the guard.
  - Tests: `tests/isswf-flow.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs`, `tests/coordinator-split.mjs` (the coordinator skill quotes "Always needs a person").
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the flow and guard tests cover today's readers; missing: the drift test and Windows path forms (this job).
  - Build: no build step.
  - Dead code: Knip in CI; remove the replaced local helpers and keep new exports used.
  - Duplicated logic: this job removes the second reader and the second glob regular expression.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `REVIEW.md` lines 14-26; `docs/en/operations.md` where it mentions "Always needs a person"; Engram project `isswf`, search "Always needs a person".
- Checks and expected evidence: `node tests/isswf-flow.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch.mjs .`, `node tests/coordinator-split.mjs .`, the new test if one is added, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change states where the list lives in an existing section.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one shared core with its two known callers.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the drift test and the path-form cases need negative controls, and the two callers must keep their behavior.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each matcher rule and the drift test have a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: this job adds a reader and changes no gate or authority; J016 owns the gate change.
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
- Target codebase base (full Git SHA): 2ea68bf6ccf0b2704cc79ad49082a6f36d9482a3
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J006.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j013`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J013/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
