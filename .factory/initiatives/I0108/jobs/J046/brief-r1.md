# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J046, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J046 and Decisions of 2026-12-19 (operator: "Arregla todos!").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j046` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J046-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: worktree preparation names a diverged local ref in its refusal, a mislabelled merge-risk gate line is refused instead of read as observe, the handoff never starts a Codegraph binary from the checkout through a relative PATH entry, review preparation hides the real-path form of its scratch directory, a guard test catches the mistake it names, three comments state the code, and three tests that ran only on Linux also run in the Windows CI job.
- Why this work is needed: these findings were resolved without a code change in earlier I0108 reviews (J044 V002 S3 and S4, J016 V001 S1, J011 V002 S5, J045 V001 S1, J006 V001 S1, J002 V001 F1, J041 V001 F1); the operator asked on 2026-12-19 to fix them all and to add the Windows CI coverage.
- Objective (plan): Worktree preparation, the merge-risk gate, the handoff and the guard tests handle the edge cases and cosmetics their reviews left open
- Size: S, small fixes in five tools, three tests and the CI workflow.

## Scope and acceptance

- Included (lines at the target base; confirm them before editing):
  - J044 S4: `compareWithInitiativeTip` in `tools/isswf-worktree-core.mjs` (refusal near line 48): when the local initiative ref has diverged, the `base-not-initiative-tip` message also says the local ref diverged at its SHA. J044 S3: the comment opening the `--initiative` block of `tests/isswf-worktree.mjs` (line 70) says the descendant ref wins.
  - J016 S1: `MODE_LINE` and `mergeRiskMode` in `tools/isswf-merge-risk-core.mjs` (lines 6-13): a line that looks like the gate line but does not match its label exactly (other case, indentation, `*` bullet, missing colon, extra spaces after the dash) makes `mergeRiskMode` return undefined, so `tools/isswf-integrate.mjs` (line 204) refuses it as `merge-risk-gate-invalid`; a setup with no such line stays observe; the exact line keeps working (tests in `tests/isswf-integrate.mjs` lines 248-252).
  - J011 S5: `tools/isswf-handoff.mjs` (line 257) resolves Codegraph with `cwd: root`; pass a working directory outside the project (for example the OS temp directory) so a relative PATH entry cannot resolve into the checkout; `tests/isswf-handoff.mjs`.
  - J045 V001 S1: `hideDirectory` in `tools/review-checks.mjs` (lines 109-128) also replaces the forms of `await realpath(directory)`, so a Windows 8.3 short temp name or a macOS `/private` link does not leave the random path in a replayed RED's output.
  - J006 S1: in `tests/isswf-dispatch-guard.mjs` (lines 121-125) the non-worker keep-whole assertion uses an `isswf-researcher` or `isswf-planner` call with the L brief, which needs no handoff and so reaches the keep-whole check, and asserts `{ allow: true }`.
  - J002 F1: the comment above `planWith` in `tests/isswf-plan-commit-guard.mjs` (line 199) says the guard reads the staged plan of the brief's initiative, which has the 2026-12-18 entry.
  - J041 F1: the `loadAllowlist` JSDoc in `tools/check-identities.mjs` (line 39) names `ALLOWLIST_LEGACY_UNREADABLE` beside the read error.
  - Windows CI: add `node tests/isswf-handoff.mjs .`, `node tests/isswf-review-prepare.mjs .` and `node tests/isswf-worktree.mjs .` as named steps of the `Package and host discovery` matrix job in `.github/workflows/quality.yml` (after line 257), in the same style as its other steps; make them pass there as far as can be judged on Linux (path forms through the injected path modules, no POSIX-only commands).
  - `tooling/quality/test-budgets.json` and `.factory/verification.json` if counts or covers change.
- Explicit exclusions: no change to the merge-risk gate's modes or levels, to integration beyond the refusal it already makes, to identity checking behavior, or to dispatch; other I0108 jobs.
- Acceptance criteria:
  1. A refusal against a diverged local ref names the divergence; the test comment matches the code.
  2. A near-miss gate line (each listed variant) is refused as `merge-risk-gate-invalid`; the exact line and a missing line behave as today.
  3. The handoff resolves Codegraph from a directory outside the project; a test shows a relative PATH entry does not reach the checkout.
  4. The scratch directory is hidden in its real-path form too; a test with a symlinked temp directory shows it.
  5. The dispatch-guard test fails if the worker-only filter around keep-whole is removed.
  6. The two comments and the JSDoc state the code.
  7. The three tests are steps of the Windows CI job; focused tests pass on Linux; no model calls.
- Impact map (at base 36727ca1316d314494374ae889349deac85146e8):
  - Consumers of the change: `prepareWorktree`; `mergeRiskMode` and its caller in `tools/isswf-integrate.mjs`; `reviewHandoff` and `resolveHost`; `runAtCommit` in `tools/review-checks.mjs`; the dispatch guard tests; the Windows CI job.
  - Existing guards and checks: `base-not-initiative-tip`, `merge-risk-gate-invalid`, `handoff-exists`; keep them refusing what they refuse today apart from the widened gate-line case.
  - Reusable helpers and contracts: `resolveHost` in `tools/isswf-host-command.mjs`, `realpath`.
  - Tests: `tests/isswf-worktree.mjs`, `tests/isswf-integrate.mjs`, `tests/isswf-handoff.mjs`, `tests/review-checks.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-plan-commit-guard.mjs`, `tests/check-identities.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions; this job adds the edge cases.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: none expected.
- Reading map: the paths of the impact map; Engram project `isswf`.
- Checks and expected evidence: `node tests/isswf-worktree.mjs .`, `node tests/isswf-integrate.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/review-checks.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-plan-commit-guard.mjs .`, `node tests/check-identities.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: only code comments and a workflow change, no guidance text.
  - isswf-interview: not selected: the findings and their recommended fixes are recorded in the reviews; the operator asked to fix them.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: independent small fixes.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the exact gate line, the missing line and the existing refusals stay as negative controls.
  - isswf-debug: not selected: causes are known from the reviews.
  - isswf-tdd: selected: each behavioral fix has a cheap local failing test first; the comment, JSDoc, test-only (J006 S1) and workflow edits need no pair.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the Codegraph working directory narrows an existing lookup; no trust boundary changes.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 36727ca1316d314494374ae889349deac85146e8
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J045 closed.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j046`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J046/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
