# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J007, r1
- Source issue or request: operator request of 2026-12-15 ("que no vuelva a ocurrir… que los consideres"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: none yet for execution: I0104 is not started. This brief is preparation only; dispatch needs the operator's start of I0104.
- Request mode: prepared, not started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j007` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J007-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: The job-brief template's `Methodology considered` lists every resource of the coordinator skill's optional methodology triggers table, each `selected` or `not selected: <reason>`; a commit that adds or changes a brief is refused when a resource is missing or has no reason, naming it; the resource list is read from the skill's table (single source); tests; en/es guides. Second part, restore the I0058 unread-methodology check: (a) `tools/isswf-dispatch.mjs` makes the launched session identity available to the attempt record (writes or hands the worker the exact `- Run: <host> session=<id>` line) so `tools/isswf-record-check.mjs` resolves the transcript; (b) when an attempt record cites a brief and no run transcript resolves, the record check reports that visibly (naming the record) instead of returning no note (`notesFor`, `catch { return []; }`, tools/isswf-record-check.mjs:44-57); (c) the "brief names methodology the run never read" note fires for a dispatched run.
- Why this work is needed: I0103 J009 briefs omitted design and verification principles although their triggers applied (J009 V002 F9), and no brief selected isswf-e2e for the live probes; the template lists only resources the author thinks apply, so an omission leaves no trace. Separately, the I0058 check that compares a brief's named methodology with what the run read stopped firing: it needs a `Run:` line, and dispatched workers do not receive their session ID, so records omit it (A records with `Run:`: I0099 0/7, I0100 4/9, I0101 0/11, I0103 1/36) and the check silently yields nothing. Operator approved this scope on 2026-12-15 ("Si actualiza").
- Objective (plan): Every brief considers every methodology resource, checked at commit; the unread-methodology check fires again for dispatched runs.
- Size: M.

## Scope and acceptance

- Included: .factory/templates/job-brief.md (Methodology considered wording), the commit-time plan guard / record check for brief files jobs/J*/brief-r*.md, a parser of the trigger table in .agents/skills/isswf-coordinator/SKILL.md, tests, the coordinator skill sentence pointing to the check, en/es guides; tools/isswf-dispatch.mjs (Run identity hand-off), tools/isswf-record-check.mjs (visible no-transcript note), .factory/templates/attempt.md Run-line wording if needed, their tests.
- Explicit exclusions: other I0104 jobs; native Windows runs beyond tests with Windows path forms.
- Acceptance criteria:
  1. The observable outcome above, covered by tests that do not call a model.
  2. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  3. A test drives the dispatch path with a stub acpx (no model) returning a session ID, and shows the attempt record carries the `Run:` line and the record check resolves that transcript fixture and emits the unread-methodology note for a named-but-unread resource.
  4. An attempt record citing a brief with no resolvable transcript gets a visible note at commit; existing records with a resolvable run are unchanged.
  5. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Checks and expected evidence: `the record-check / plan-guard test file`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a guard that failed silently; the test must prove the note appears on the real dispatch path, not only in isolation.
  - isswf-debug: not selected: cause already diagnosed (missing `Run:` line, swallowed error); recorded above.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: not selected: no trust boundary change.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/tdd.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` high or Claude Opus medium), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 2159ed1a342978a41651670933b8f7088255bf0d (head of `initiative/I0103`). If I0103 J008 or its close changes the included paths, write r2 on the new base before dispatch.
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None (merge after J004, which edits the same skill); I0103 closed (merged to main) before start.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
