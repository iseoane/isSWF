# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J013, r3 (scope reduced by the operator after V001: direct push to the base and its CI trigger only)
- Source issue or request: operator request of 2026-12-16 ("sí, añádelo a I0104"), after the push of `.factory/retrospectives/2026-12-16-i0103.md` was refused.
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator's go for J013 of 2026-12-17 ("ok dale!"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j013` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: round 2 correction by the coordinator inline, because it mostly removes code and this machine is short of memory.
- Coordinator-assigned ID; do not reuse it: I0104-J013-r3
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: a push to the base whose changes are only `<state>/initiatives/` paths and regular-file retrospectives `<state>/retrospectives/<name>.md` passes the records push guard under the existing records-only grant, and a retrospective with a usual dated name starts no Quality run. Every other path, file type or rename keeps the current behavior. The stamp gate, the code tip and the pull request classifier do not change.
- Why this work is needed: a retrospective is a record, but only `initiatives/` counts as one, so a single Markdown file needs a pull request, a stamp and the full CI run on two platforms.
- Objective (plan): Retrospectives count as records.
- Size: S.

## Scope and acceptance

- Included: tools/isswf-records-push-guard-core.mjs, the push `paths-ignore` of .github/workflows/quality.yml, tests/isswf-records-push-guard.mjs, `.factory/verification.json`, tooling/quality/stale-statements.json, .agents/roles/references/retrospective.md, en/es operations, development and reference guides.
- Explicit exclusions: other I0104 jobs; tools/isswf-integration-gate-core.mjs, tools/isswf-integrate.mjs and tooling/quality/docs-only.mjs, whose r2 changes are reverted to the base.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes (the coordinator runs it in WSL).
  4. A retrospective path is exactly `<state>/retrospectives/<name>.md`, a direct child, with the name characters that retrospective.md allows (ASCII letters, digits, `.`, `_`, `-`). A subdirectory, another extension or letter case, a look-alike directory such as `retrospectives-x/`, a `..` segment and the other state directory keep the current behavior.
  5. The guard reads the Git entry mode: a retrospective passes only as a regular file (mode 100644) on each side that exists. A symlink, a gitlink, an executable file and a type change are refused, each with a Git fixture test.
  6. The missing grant still refuses a push of a retrospective, as it does for initiative records.
  7. The workflow filter is a subset of the guard rule and uses only documented pattern syntax: `[0-9]+-[0-9]+-[0-9]+-[a-z0-9]+.md`, with one or two words after the date. A name outside it starts the normal run. A test checks that the filter holds no wider retrospective pattern.
  8. Negative controls run through the guard test itself: each widening of the rule (whole directory, look-alike directory, other state, letter case, name characters, entry mode) makes a named assertion fail.
- Checks and expected evidence: the records push guard test, `node tests/verification-covers.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --stale`, oxlint and Knip; wall-clock time of each. Run one test at a time: this machine has little free memory.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: the gates must keep refusing every other path.
  - isswf-debug: not selected: the cause is known and reproduced.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: the change relaxes what reaches the base without a pull request.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Reading map, at the target base (line numbers from `git grep`):
  - `tools/isswf-records-push-guard-core.mjs:41,65-67`: the offending path and both refusal texts, which name `initiatives/` only.
  - `.github/workflows/quality.yml:10-12`: `paths-ignore` of the push trigger.
  - Guides: `docs/en/development.md` ("Documentation-only pull requests", "Records-only pushes"), `docs/en/operations.md` (push guard, integration gate), `docs/en/reference.md` ("Records-only direct push"), and their Spanish mirrors; `.agents/roles/references/retrospective.md`, "Store the record".
- Other places that define a record. State in the attempt whether each changes and why; the expected answer is no change, and a needed change is reported, not made:
  - review coverage, `tools/isswf-handoff-coverage-core.mjs`;
  - the close gate, `tools/isswf-plan-commit-guard-core.mjs:87,97`, and `tools/isswf-verify.mjs:295`: they compare with the verified head, and a retrospective is written after the close;
  - miss detection, `tools/isswf-misses-core.mjs:8`.
- Test coverage of the acceptance: the guard test covers criteria 1, 2, 4, 5, 6 and 8 mechanically, and its workflow assertion covers 7. The review is combined because the change relaxes a gate.
- TDD evidence: a test-only RED commit, then GREEN. The negative tests of criterion 4 pass at RED by design; say so and show that each fails when the definition is widened to the whole `retrospectives/` directory, as one sensitivity run.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` low, the operator's choice of 2026-12-17), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 2; V001 (fail, HIGH).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): 2f362c74804a8d909d41d58729861557e4cf7460
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-16-i0103.md`.
- Pending decisions: None. Known limit accepted with this scope: a retrospective that reaches the base while a job is open is not a record for the stamp gate, so that job may need a new stamp. A push to `ci/**` is outside the guard, so a symlink with a usual retrospective name starts no run there; it still cannot reach the base without a pull request.

## Dependencies and ownership

- Dependencies: J011, completed.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain; this is guard code, so ask the operator then.
