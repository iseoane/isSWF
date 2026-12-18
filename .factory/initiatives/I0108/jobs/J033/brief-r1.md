# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J033, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J033 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j033` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Opus medium, the operator's rule of 2026-12-18 for size M) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J033-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.

## Objective

- Observable outcome: The integration identity check reads the allowlist only from the chosen isSWF-owned location; this repository's own guard and CI keep working; existing projects get a documented migration and a clear refusal until they move; en/es docs; focused tests.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): isSWF reads its identity allowlist from an isSWF-owned location, so a project's own `.github/allowed-identities.json` never collides with it (issue #79)
- Size: M, contract change with migration.

## Scope and acceptance

- Included: `tools/check-identities.mjs` (`ALLOWLIST_PATH` and its reader), `tools/isswf-integrate.mjs` (`identityRefusal`), this repository own guard and CI (`.github/workflows/quality.yml` reads `.github/allowed-identities.json`; keep it working), the new file under the state directory (`.factory/` here, `.isswf/` in new projects), packaging allowlists if the file is a template, their tests, en/es installation and operations docs with the migration.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. The integration identity check reads the allowlist only from the chosen isSWF-owned location; this repository's own guard and CI keep working; existing projects get a documented migration and a clear refusal until they move; en/es docs; focused tests.
- Reading map (lines at the target base; confirm them before editing): issue #79 (`gh issue view 79`); `tools/check-identities.mjs:10` (`ALLOWLIST_PATH`); `tools/isswf-integrate.mjs:95` (`identityRefusal`) and the J032 schema check on this base; `.github/workflows/quality.yml:75`; `docs/installation.md` for the state directory rules (`.isswf/` new, `.factory/` legacy).
- Checks and expected evidence: `node tests/check-identities.mjs .` (or the identity test that exists), `node tests/isswf-integrate.mjs .`, `node tests/isswf-integrate-refusals.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es installation and operations docs describe the new location and the migration.
  - isswf-interview: not selected: the one open question (location) was answered by the operator on 2026-12-18 ("3 B"), recorded in the plan Decisions.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: a contract change with a migration and a refusal.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: old location, new location, foreign schema and missing file each need a case.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the allowlist reader is a pure seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the identity check guards what reaches the base branch; the change must not let a project file widen it.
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
- Target codebase base (full Git SHA): b61daa4f1afafa56faafbee955d861753d4f4ede
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J032 (base is its reviewed head; J032 makes a foreign-schema file refuse cleanly). Operator decision 2026-12-18 ("3 B"): the allowlist is a file under the state directory, not a Git setting.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j033`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J033/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `opus` medium (size M).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
