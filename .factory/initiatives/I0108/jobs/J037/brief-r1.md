# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J037, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J037 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j037` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J037-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: The attempt template no longer leaves a label line ending in a space when its nested lines are filled; the record checker used by attempt and review records (and the plan commit guard for staged records) refuses a record line with trailing whitespace, naming file and line; an attempt record's `git diff --check` line must name the base range it ran over (`git diff --check <base> <candidate>` or equivalent), otherwise it is refused as unbound; focused tests cover both refusals and an accepted record; en/es docs match. Found 2026-12-18: J009 V002 F6, J023 V001 F1 and J032 V001 F1 failed on this alone.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): Trailing whitespace in an initiative record and a `git diff --check` reported clean without the candidate range are caught when the record is written, not by the reviewer
- Size: S, record check.

## Scope and acceptance

- Included: `.factory/templates/attempt.md` and `.factory/templates/review.md` (label lines that end in a space), `tools/isswf-record-check-core.mjs` (`checkRecord`, `reportedChecks`), `tools/isswf-plan-commit-guard-core.mjs` only if it does not already reuse `checkRecord`, their tests, en/es docs that describe the record check.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. The attempt template no longer leaves a label line ending in a space when its nested lines are filled; the record checker used by attempt and review records (and the plan commit guard for staged records) refuses a record line with trailing whitespace, naming file and line; an attempt record's `git diff --check` line must name the base range it ran over (`git diff --check <base> <candidate>` or equivalent), otherwise it is refused as unbound; focused tests cover both refusals and an accepted record; en/es docs match. Found 2026-12-18: J009 V002 F6, J023 V001 F1 and J032 V001 F1 failed on this alone.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-record-check-core.mjs:216` (`reportedChecks`), `:409` (`checkRecord`); `tools/isswf-plan-commit-guard-core.mjs:8` and `:157` (it reuses `checkRecord`); `.factory/templates/attempt.md:47` (the red/green label); the J009 V002 F6, J023 V001 F1 and J032 V001 F1 records.
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/isswf-plan-commit-guard-records.mjs .`, `node tests/isswf-plan-commit-guard.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the attempt template and en/es docs change.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: one record rule used by the record check and the plan commit guard.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: refused and accepted records need paired cases, including CRLF.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: checkRecord is a pure seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5794a63cd93b2706d0f85a089fc9ef824c234352
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j037`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J037/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
