# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J002, r1
- Source issue or request: I0093 retrospective proposal, added to the I0094 plan (operator 2026-12-08).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j002` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: a `tools/review-checks.mjs` spec entry can name a commit; that command runs in a temporary detached worktree at that commit, the block records the commit next to the command, and the candidate checkout stays clean.
- Why this work is needed: a TDD RED at an earlier commit is today rerun by hand and stays unbound in the handoff (I0093 retrospective).
- Size: M.

## Scope and acceptance

- Included paths or behavior: `tools/review-checks.mjs` (spec shape: a command entry may carry a full commit SHA, for example `{ "argv": [...], "commit": "<sha>" }`, while a bare argv array keeps today's meaning); the per-check result names `commit`; the temporary worktree (`git worktree add --detach` under the OS temp directory) is removed in a `finally`, also on failure and timeout, and an unknown commit is refused before any command runs. Tests in `tests/review-checks.mjs`; docs in `.agents/hosts/bound-review-evidence.md` and, if operations docs describe the spec, `docs/en/operations.md` and `docs/es/operations.md`.
- Explicit exclusions: review-prepare, the handoff format beyond the checks block, the dispatch guard.
- Acceptance criteria: plan J002 acceptance: an entry naming a commit runs there and the block records the commit; the candidate checkout stays clean and the temporary worktree is removed, also on failure or timeout (the test asserts `git worktree list` has no leftover entry); tests run on Linux and Windows CI; docs en/es where the spec is documented.
- Checks and expected evidence: `node tests/review-checks.mjs .`; `node tooling/quality/check-test-budgets.mjs` (budget entry `tests/review-checks.mjs` is 31; raise it only with the measured count); `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: the test file already holds per-risk cases and new cases cover the change; design principles: keep the bare-argv form valid so existing callers are unchanged.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: worktree cleanup on every exit path, no change to bare-argv behaviour, Windows paths. Spec: plan J002 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5979e5276bcc1a94c083f98bebedad363033ac11
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/review-checks.mjs:15` validateSpec accepts only argv arrays; `:86` runReviewChecks runs all commands in `spec.repository` and checks HEAD equals the candidate before and after; `tests/review-checks.mjs` uses `tests/support/git-fixture.mjs`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j002`, branch `i0094-j002`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j002`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
