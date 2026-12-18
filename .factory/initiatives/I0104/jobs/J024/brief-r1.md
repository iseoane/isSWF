# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J024, r1
- Source issue or request: `.factory/initiatives/I0104/plan.md`, decision of 2026-12-17 (coordinator wait loops on `pgrep -f`); accepted by the operator ("Ok").
- Trusted authorization reference: I0104 started and approved by the operator; operator 2026-12-17 in conversation ("Ok ambas iniciativas están aprobadas así que puedes avanzar con todo").
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j024` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J024-r1
- Memory and index: Engram project `isswf`; Codegraph optional (on the primary checkout only).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: A factory command waits until every named dispatch record directory holds its `result.json`, or a named tier run writes its result file, within a timeout; it exits non-zero on timeout and reports each run's status, without matching process names. On Claude, the plugin hook refuses a Bash command that loops on `pgrep -f` (or `pkill -f` as a wait), naming the wait command; Pi's host guide names the same command.
- Why this work is needed: two coordinator wait loops on `pgrep -f` matched their own shell and ran for 1h41 on 2026-12-17.
- Objective (plan): The coordinator waits for dispatches and tiers with a factory command instead of ad hoc process loops.
- Size: S.

## Scope and acceptance

- Included: a wait command under `tools/` with a pure core (polling with an injectable clock and filesystem read); a rule in the shell command guard core (`tools/isswf-command-core.mjs`, `guardCommand`) for `pgrep -f`/`pkill -f` wait loops; tests; packaging in `tools/factory-package.mjs` if a new module is added; en/es operations guides, `.agents/hosts/claude-code.md` and `.agents/hosts/pi.md`.
- Explicit exclusions: other I0104 jobs; changing how dispatches or tiers write their results; any change to `isswf-dispatch` beyond reading its `result.json`.
- Acceptance criteria:
  1. The observable outcome above. The command takes one or more record directories or result-file paths and a timeout; its output is one JSON object with each run's status (`finished`, `failed`, `timeout`, or `pending` at timeout, read from `result.json`, and the exit status of a tier result where one is named).
  2. The guard refuses a shell command that waits by matching process names with `pgrep -f` or `pkill -f` in a loop, and allows unrelated uses of `pgrep` that do not loop. It fails open like the other rules.
  3. Tests without a model call cover Linux and Windows path forms, an already finished run, a run that finishes during the wait, a timeout, and the guard's refuse and allow cases.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (confirm before editing):
  - `tools/isswf-command-core.mjs`: `guardCommand` and its existing rules (for example the CI-waiting rule) to follow.
  - `tools/isswf-dispatch-core.mjs`: where `result.json` is written and its `status` values.
  - `tools/isswf-verify.mjs`: what a tier run writes, to decide what "a tier run writes its result" means; if a tier writes no result file, report it and cover only dispatches plus a named file.
- Checks and expected evidence: the new core test, the command guard tests, `node tests/package-metadata.mjs .` if packaging changes, `node tooling/quality/check-docs.mjs`, `git diff --check`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the guides name the wait command.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: a new command with a polling core and a guard rule.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: tests must show waiting, timeout and the guard cases.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the polling core and the guard rule have cheap test seams.
  - isswf-e2e: not selected: no live journey is required.
  - isswf-security: not selected: no trust boundary is widened; the guard only refuses and the command only reads.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): fb47a495a4e1dba5e0b303ad92df2410f0691929
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
