# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J009, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J009 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j009` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J009-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.

## Objective

- Observable outcome: `isswf dispatch` refuses a task file that omits the canonical path of a resource the brief marks `selected`; after the run, a command reports each selected resource as observed-read or not-read from `stream.ndjson` for Claude and Pi, and an unread one is reported before review; en/es docs; focused tests without model calls.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): Dispatch verifies that the task file names every methodology resource the brief selects, and the coordinator's result check verifies from the run trace that the child read each one
- Size: M, dispatch inputs and trace reading for Claude and Pi.

## Scope and acceptance

- Included: `tools/isswf-dispatch-core.mjs` (task file checks), `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-brief-methodology-core.mjs` (`briefMethodologyProblems`, `triggerResources`), a new trace reader for `stream.ndjson` of Claude and Pi, its CLI, tests, en/es operations guide.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. `isswf dispatch` refuses a task file that omits the canonical path of a resource the brief marks `selected`; after the run, a command reports each selected resource as observed-read or not-read from `stream.ndjson` for Claude and Pi, and an unread one is reported before review; en/es docs; focused tests without model calls.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-brief-methodology-core.mjs:12-18`; `tools/isswf-dispatch-guard-core.mjs:19-52` (`BRIEF_PATH`, `fullShaAfter`, `callsOf`); `tools/isswf-dispatch-core.mjs:758` and `:873` (record dir and `stream.ndjson`); `tools/isswf-runs-view-core.mjs` (tail reader of the stream). J011 edits the read rules in `tools/isswf-dispatch-core.mjs` in parallel: keep changes local to the task-file checks.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, the new trace test with recorded Claude and Pi stream fixtures; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es operations describe the input and trace checks.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: the dispatch contract gains a required input and a trace report shared by Claude and Pi.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: refusal and not-read cases need negative tests from recorded streams.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: parsing a recorded stream is a pure seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the trace must not be satisfiable by text the child writes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b3beef21a2c95cc9f8087c0bec12bc828d6010d2
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j009`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J009/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
