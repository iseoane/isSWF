# Job brief

## Identity and authorization

- Job ID and brief revision: I0106 J001, r1
- Source issue or request: `.factory/initiatives/I0106/plan.md`, Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0106-j001` in its worktree only; no package installs, no live model dispatches. Coordinator: no live model dispatches; merge into `initiative/I0106` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0106-J001-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: the CI coverage test reports a Quality workflow step that runs `claude plugin test` without a manifest row or a written exemption, and the manifest has that row.
- Why this work is needed: PR #73 failed on Windows in a hook test that no local check row covered (retrospective F1, F2; P7 reopened).
- Objective (plan): Every CI host-test step has a local check row
- Size: S (one test reader and one manifest row).

## Scope and acceptance

- Included: `tests/verification-ci-coverage.mjs`, `.factory/verification.json`, the en/es development guide if it lists the coverage rule.
- Explicit exclusions: other workflow steps that are not test runs; the Windows host test itself.
- Acceptance criteria:
  1. The coverage reader also recognizes the workflow steps that run `claude plugin test` (the `cli-wrapper.cjs plugin test .` command) with their platforms, and reports such a step without a row or a valid exemption, as it does for `tests/*.mjs`.
  2. The manifest gets a row for that command with the platforms where it runs locally; where it cannot run locally (for example Windows without the host), the row or exemption says so with a reason the test accepts.
  3. Unit cases in the test cover a host-test step with and without a row; the test passes on the real workflow and manifest.
- Reading map (lines at the target base; confirm them before editing):
  - `tests/verification-ci-coverage.mjs:26` `workflowTests`, `:117` `ciCoverageGaps`, cases from `:160`.
  - `.github/workflows/quality.yml:235` (the `plugin test` step).
  - `.factory/verification.json` row shape (for example `check-identities` near line 54); the verification guard checks the manifest at commit.
- Checks and expected evidence: `node tests/verification-ci-coverage.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: guide text if the rule is described there.
  - isswf-interview: not selected: not relevant to this change.
  - researcher: not selected: not relevant to this change.
  - design principles: not selected: not relevant to this change.
  - execution principles: not selected: not relevant to this change.
  - verification principles: selected: the change is a coverage check.
  - isswf-debug: not selected: not relevant to this change.
  - isswf-tdd: selected: the reader is pure and cheap to test.
  - isswf-e2e: not selected: not relevant to this change.
  - isswf-security: not selected: not relevant to this change.
  - isswf-performance: not selected: not relevant to this change.
  - isswf-observability: not selected: not relevant to this change.
  - isswf-handoff: not selected: not relevant to this change.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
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
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0106/jobs/J001/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0106`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles; no live model dispatches.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0106 start once review passes and the job-tier stamp is on the head.
