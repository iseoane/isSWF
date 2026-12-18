# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J022, r1 (split from J003 after its V001)
- Source issue or request: `.factory/retrospectives/2026-12-15-i0103-partial.md`, proposals accepted by the operator 2026-12-15 ("Todas"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the split, 2026-12-17 ("Dejalo ya dividido"), recorded in the I0104 plan Decisions. Paused by the operator: do not dispatch before the operator resumes.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j022` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0104-J022-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security, isswf-handoff.

## Objective

- Observable outcome: review preparation gives the reviewer the result of every check the brief names and of the recorded RED and GREEN at their commits; what did not run, or could not be reproduced, is listed with its reason.
- Why this work is needed: since I0095, 50 review records report incomplete RED evidence and 49 a named check that nobody ran for the reviewer.
- Objective (plan): Review preparation replays the recorded RED and GREEN.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-review-prepare.mjs, tools/isswf-review-checks-core.mjs, tools/review-checks.mjs, tests/isswf-review-prepare.mjs, tooling/quality/test-budgets.json, the red/green field of .factory/templates/attempt.md, .agents/skills/isswf-coordinator/references/review-dispatch.md, en/es operations guides, `.factory/verification.json`.
- Explicit exclusions: the reviewer profile, the review template and the record check (J003); tools/isswf-dispatch-guard-core.mjs and tools/isswf-flow*.mjs (J019); other I0104 jobs.
- Acceptance criteria:
  1. Only a command that the brief lists at the checkpoint runs. An attempt supplies the commits of a pair, never a new command; attempts are read from the reviewed candidate, not from the working directory (J003 V001 F1).
  2. A RED counts as reproduced only when the test process itself ends with an assertion failure. A timeout, a signal, a spawn error, a missing script and a worktree fault are reported as infrastructure failures, and none of them stops the handoff (F2).
  3. The attempt template states one line per pair: RED SHA, GREEN SHA and its command. A line in another form is reported as unreadable; a pair never takes the command of another pair (F3).
  4. RED is a strict ancestor of GREEN, and GREEN of the candidate. A repeated pair keeps its attribution to each attempt; the latest attempt runs first and the limit leaves out the older ones, by name (F4).
  5. Every check the brief names, in one line or in nested bullets, has a result or a reason; the bare `git diff --check` uses the range result; a checkout at another commit or with changes gives a reason for each check instead of a refusal (F5).
  6. The time the replay adds is bounded and printed. On Windows the coordinator can skip it with a flag, and the skip is visible to the reviewer.
  7. Tests call no model and cover Windows and Linux path forms, paths with spaces, and checkout and cleanup failures (F8). `node tooling/quality/check-docs.mjs` and `git diff --check` pass; the coordinator runs the job tier in WSL before the review.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: selected: detached worktrees per replay must be bounded and cleaned up.
  - verification principles: selected: the job produces replay evidence.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: prepare runs recorded commands.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` from the primary checkout (Pi `openai-codex/gpt-6.2-sol` low), handoff from `isswf-review-prepare` with a dedicated `--out`; every real defect in one round; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): f89cfa52eb386166aa8c4a2182938040be888516; set it to the `initiative/I0104` tip in a new revision before the start.
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/initiatives/I0104/jobs/J003/V001.md`. Earlier code to reuse where it fits these criteria: commits 3b74e7e73f50adedf24fb0bf2473a19a4d37ae1f, d7d012dee567e89322c30bab9d46107987ed24ba and d59d8d41c85a887217a04bd336234e7d677250bd of the local branch `i0104-j003`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
