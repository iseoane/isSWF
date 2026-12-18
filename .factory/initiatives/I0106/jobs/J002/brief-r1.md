# Job brief

## Identity and authorization

- Job ID and brief revision: I0106 J002, r1
- Source issue or request: `.factory/initiatives/I0106/plan.md`, Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0106-j002` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0106` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0106-J002-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: `isswf-integrate job` refuses, before merging into the initiative branch, a range whose commits carry an author, committer or trailer identity that `.github/allowed-identities.json` does not allow, naming the commits and emails.
- Why this work is needed: Three merges with a disallowed email reached `initiative/I0104` and were found only by the PR Identity guard, which cost a 221-commit rewrite (retrospective F3).
- Objective (plan): Merging a job into the initiative branch refuses a disallowed identity
- Size: M (integration code with Linux and Windows path forms, MEDIUM risk).

## Scope and acceptance

- Included: `tools/isswf-integrate*.mjs` (the initiative merge path), `tools/check-identities.mjs` (reuse `checkRevisions`/`loadAllowlist`; export only what is needed), their tests, the en/es operations guide.
- Explicit exclusions: the pre-push hook and the CI Identity guard; the allowlist contents; history rewriting.
- Acceptance criteria:
  1. Before `mergeIntoInitiative` writes the merge, the commits the merge would add to the initiative branch (and the merge commit identity it would create, from the configured Git identity) are checked with the same rules as `tools/check-identities.mjs`; a problem refuses with a stable code, the commits and emails, and nothing is merged or pushed.
  2. An allowed range merges exactly as before; the allowlist is read from the project being integrated.
  3. Tests without model calls cover an allowed range, a disallowed author, a disallowed committer and a disallowed merge identity, with Linux and Windows path forms where paths appear.
  4. The en/es operations guide states the refusal and how to fix it.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-integrate.mjs:94` `mergeIntoInitiative`, `:163` `jobState`, `:244` `integrate`.
  - `tools/check-identities.mjs:16` `loadAllowlist`, `:43` `identityProblems`, `:53` `environmentProblems`, `:77` `checkRevisions`.
  - Existing integrate tests under `tests/` (search for `isswf-integrate`).
- Checks and expected evidence: `node tests/isswf-integrate.mjs .` (or the integrate test that exists), `node tests/check-identities.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guide.
  - isswf-interview: not selected: not relevant to this change.
  - researcher: not selected: not relevant to this change.
  - design principles: selected: one identity rule shared with the CI guard.
  - execution principles: selected: refuse before any write.
  - verification principles: selected: regression tests for each identity source.
  - isswf-debug: not selected: not relevant to this change.
  - isswf-tdd: selected: refusal paths are cheap to test with a temporary repository.
  - isswf-e2e: not selected: not relevant to this change.
  - isswf-security: selected: identity is a trust check; the refusal must not leak more than the emails already in the commits.
  - isswf-performance: not selected: not relevant to this change.
  - isswf-observability: not selected: not relevant to this change.
  - isswf-handoff: not selected: not relevant to this change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards. The change touches integration code; risk MEDIUM.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ba6e0fc0f166ce1cb7a46c7956e4e8088bc65f33
- Referenced input paths: `.factory/initiatives/I0106/plan.md`, `.factory/retrospectives/2026-12-18-i0103-i0105.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0106/jobs/J002/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0106`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0106 start once review passes and the job-tier stamp is on the head.
