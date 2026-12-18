# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J011, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J011 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j011` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J011-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security, isswf-handoff.

## Objective

- Observable outcome: `isswf-review-prepare` adds to the handoff the callers and tests of each changed symbol (Codegraph when indexed, a bounded Git search otherwise, with the source named); the reviewer's read policy on Claude and Pi admits exactly those files at the candidate; the reviewer guidance says to assess them; a size bound with a named truncation; en/es docs; focused tests without model calls on Linux and Windows paths.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): The review handoff lists the consumers and tests of the symbols the candidate changes, and the reviewer may read them, so a break outside the diff is visible to review
- Size: M, review handoff contents and the reviewer read policy on both hosts.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs`, `tools/isswf-handoff-core.mjs`, `tools/isswf-dispatch-core.mjs` (Claude read rules) and the Pi read-only profile, `.agents/roles/reviewer.md` or `.agents/roles/references/review.md`, their tests, en/es operations guide.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. `isswf-review-prepare` adds to the handoff the callers and tests of each changed symbol (Codegraph when indexed, a bounded Git search otherwise, with the source named); the reviewer's read policy on Claude and Pi admits exactly those files at the candidate; the reviewer guidance says to assess them; a size bound with a named truncation; en/es docs; focused tests without model calls on Linux and Windows paths.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-dispatch-core.mjs:182-192` and `:884` (Read rules for handoff files and `.agents/`); `tools/isswf-handoff-core.mjs`; `tools/isswf-review-prepare.mjs`; `tests/isswf-dispatch-read-rules.mjs`.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .`, `node tests/isswf-dispatch.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: reviewer guidance and en/es operations change.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: the handoff envelope gains a consumer list read by both hosts.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: bound and truncation cases need negative tests.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: listing callers is a pure seam with fixtures.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the reviewer read policy widens; it must admit exactly the listed files.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: selected: the handoff envelope changes.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`, `.agents/skills/isswf-handoff/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d7c9af777102c279a5861ad455608d66e8c69b40 (head of PR #77, which carries this brief; `initiative/I0108` starts from it)
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j011`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J011/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
