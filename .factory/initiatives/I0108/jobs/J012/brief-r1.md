# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J012, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J012 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j012` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J012-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: The coordinator's brief reference asks for the checks of the affected behavior, not only of the changed lines (naming the consumers and their tests, including the consumer list J011 adds to the review handoff when available); `isswf-review-prepare prepare` refuses, with a named code, a reviewer handoff whose brief names no check in `Checks and expected evidence`; flows that never call it for a model review (mechanical closure, `isswf-handoff code-only`) are unaffected; en/es docs; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found review handoffs that replayed only the tests of the changed lines, so a broken consumer went unobserved; and a brief with no listed check gives the handoff nothing to replay (`briefChecks` returns an empty list and `selectChecks` runs only the range check).
- Objective (plan): A semantic review handoff names the checks of the affected behavior, not only of the changed lines, and is refused without any
- Size: S, review-prepare refusal and brief guidance.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs` (the refusal, before any worktree or handoff is written), `tools/isswf-review-checks-core.mjs` only if a helper is needed, `.agents/skills/isswf-coordinator/references/brief.md` (the `Checks that would demonstrate the result` bullet: checks of the affected behavior and its consumers' tests), `.agents/skills/isswf-coordinator/references/review-dispatch.md` if it must name the refusal, their tests (`tests/isswf-review-prepare.mjs`), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that list review-prepare refusals.
- Explicit exclusions: other I0108 jobs; `isswf-handoff code-only` and any review path that does not run `isswf-review-prepare prepare`; persisted keys and record names stay unchanged; no change to grants or authority; whether the listed checks cover the affected behavior is the reviewer's judgment, the tool only requires at least one.
- Acceptance criteria:
  1. `isswf-review-prepare prepare` with a brief whose `Checks and expected evidence` field names no check (as `briefChecks` reads it) refuses with a named code, writes no handoff, and creates no review worktree.
  2. A brief that names at least one check prepares as before.
  3. `brief.md` asks the coordinator to list the checks of the affected behavior, including the tests of the consumers (from the impact map or the handoff's consumer list), not only those of the changed lines.
  4. Code-only and mechanical flows are unaffected (a test or a stated reason why no path reaches the refusal).
  5. en/es docs updated; CRLF briefs parse the same.
- Impact map (at base d14823aece5d0d16f076b224e166ae0633854df7):
  - Consumers of the change: `tools/isswf-review-prepare.mjs` `prepare` (brief read at `:82`, worktree creation at `:44-63`, checks at `:170-195`), the coordinator's review dispatch (`.agents/skills/isswf-coordinator/references/review-dispatch.md:16`).
  - Existing guards and checks: `briefChecks` (`tools/isswf-review-checks-core.mjs:35-50`), `selectChecks` (`:52-75`), the existing refusals (`brief-not-found`, `worktree-*`, `checks-*`).
  - Reusable helpers and contracts: `recordError` codes and their en/es documentation; J011's consumer list (`tools/isswf-handoff-core.mjs:221-272`, `consumersBlock`).
  - Tests: `tests/isswf-review-prepare.mjs`, `tests/isswf-review-checks-core.mjs` if present, `tests/isswf-handoff.mjs` (code-only path).
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: review-prepare has focused tests per refusal; missing: a brief with no checks (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse `briefChecks`; no second parser of the checks field.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "review handoff affected behavior checks".
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-handoff.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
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
- Target codebase base (full Git SHA): d14823aece5d0d16f076b224e166ae0633854df7
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J010.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j012`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J012/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
