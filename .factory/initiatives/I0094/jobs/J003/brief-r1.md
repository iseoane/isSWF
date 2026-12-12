# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J003, r1
- Source issue or request: I0095 retrospective, added to the I0094 plan (operator 2026-12-12).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j003` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: `isswf-review-prepare prepare` reads the commands that the previous review record of the job names (backticked commands in its convergence advice and required corrections), runs each one that the brief's "Checks and expected evidence" also lists with `tools/review-checks.mjs` at the candidate, supplies the resulting `isswf.review-checks` block beside the handoff (path, bytes and sha256 in the envelope, and one prompt line), and records every other named command as skipped with a reason; a review with no prior record or no named command is unchanged.
- Why this work is needed: reviewers have no shell, so in I0094 they asked for checks they could not run, and the coordinator copied results by hand into attempt records (I0095 retrospective).
- Size: M.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-review-prepare.mjs` (`prepareReview`: after the prior records are read and before the record is created); a small pure helper that extracts backticked commands from a record's `Convergence advice:` and `Required corrections or unresolved questions:` lines and matches them, after whitespace normalization, against the backticked commands of the brief's `Checks and expected evidence:` line; `tools/review-checks.mjs` called in-process (`runReviewChecks`) on the `--worktree` checkout when given, else on the project checkout, which must then be clean and at the candidate (refuse with a clear code otherwise, before the record). The block is written write-once beside the handoff files; commands are split into argv without a shell and only `node` and `git` commands are eligible (others skipped as `not-eligible`). Tests in `tests/isswf-review-prepare.mjs`; docs: `.agents/hosts/bound-review-evidence.md` "Supply candidate-bound checks", `.agents/skills/isswf-handoff/SKILL.md`, and `docs/en/operations.md` / `docs/es/operations.md` where review-prepare is described.
- Explicit exclusions: never run a command that is only in model text: `.agents/hosts/bound-review-evidence.md` "Command source" requires commands from the coordinator or brief, so the brief list is the allowlist and the prior review only selects from it; no shell parsing (quotes, pipes, redirects make a command `not-eligible`); the dispatch guard and plugin are unchanged unless the new prompt line makes them refuse, which a test must show it does not.
- Acceptance criteria: plan J003 acceptance: named checks from the prior review appear in the `isswf.review-checks` block or with a recorded skip reason (`not-in-brief`, `not-eligible`); a review with no named checks is unchanged; a failing check is recorded, not a refusal; tests on Linux and Windows CI; docs en/es.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`; `node tests/review-checks.mjs .`; `node tests/isswf-handoff.mjs .`; `node tests/isswf-dispatch-guard.mjs .`; `node tools/check-test-budgets.mjs` (raise a budget only with the measured count); `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: per-case assertions in the existing review-prepare test; design principles: allowlist from the brief, no shell, refusals before the record.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: commands run only when the brief lists them, argv without a shell, refusals before the record, write-once block with digest. Spec: plan J003 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 9c0cba6e50646fbaa6798afe46f2dc1d699a991f
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-review-prepare.mjs` `prepareReview` reads prior `V` records (`reviewIds`, `recordText`) and creates the worktree (J007) before the record; `tools/review-checks.mjs` `runReviewChecks` requires a clean checkout at the candidate and accepts bare argv or `{argv, commit}` entries (J002); `.agents/hosts/bound-review-evidence.md` "Supply candidate-bound checks".
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002 and J007 (merged).
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j003`, branch `i0094-j003`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j003`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
