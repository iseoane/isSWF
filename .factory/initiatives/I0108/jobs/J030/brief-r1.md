# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J030, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J030 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j030` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J030-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.

## Objective

- Observable outcome: On a push, coverage accepts V records present in the pushed commits as well as on origin/main, with the same checks on their content; a V record only on the branch still cannot cover a commit outside its job's range; en/es docs; focused tests.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): The integration gate counts reviews recorded on the pushed branch itself, so a records branch that carries its own reviews can be pushed before merge
- Size: S, gate change.

## Scope and acceptance

- Included: `tools/isswf-handoff.mjs` (`coverage`), `tools/isswf-integration-gate-core.mjs`, their tests, en/es docs that describe the integration gate.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. On a push, coverage accepts V records present in the pushed commits as well as on origin/main, with the same checks on their content; a V record only on the branch still cannot cover a commit outside its job's range; en/es docs; focused tests.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-handoff.mjs:226` (`coverage`, reads review records from the base ref); `tools/isswf-integration-gate-core.mjs` (`integrationsIn`, `pushedRefs`); memory: coverage reads review records from origin/main.
- Checks and expected evidence: `node tests/isswf-handoff.mjs .`, `node tests/isswf-integration-gate.mjs .` (or the gate test that exists); `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es docs describe where coverage reads review records.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: one coverage rule for the base and the pushed commits.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: a branch-only record must not cover commits outside its job.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: coverage over fixture repositories is a cheap seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the gate decides what may be pushed.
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
- Target codebase base (full Git SHA): ac9611b8560a710ada6dd00a2b6437ecae9c75a0
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j030`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J030/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
