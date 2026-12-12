# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J005, r1
- Source issue or request: I0093 retrospective proposal, added to the I0094 plan (operator 2026-12-08).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j005` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: a quality check fails when packaged text under `.agents/skills/` tells the reader to run a factory tool as a bare `node tools/<name>.mjs` instead of `node <factory-root>/tools/<name>.mjs`, and passes on the factory-root form.
- Why this work is needed: installed projects do not have `tools/`; a bare path runs the target project's file or nothing (I0093 retrospective).
- Size: S, one check plus one text fix.

## Scope and acceptance

- Included paths or behavior: a new test `tests/factory-root-invocations.mjs` (or an equivalent assertion in an existing packaged-text test if one already scans `.agents/skills/`), its registration in `tools/check-quality.mjs` `testTable` (line 140), a budget entry in `tooling/quality/test-budgets.json`, an entry in `.factory/verification.json` (covers: the test and `.agents/skills/`), and the fix of the one current violation: `.agents/skills/isswf-setup/SKILL.md:120` (`node tools/isswf-verify.mjs ...` → `node <factory-root>/tools/isswf-verify.mjs ...`).
- Explicit exclusions: text outside `.agents/skills/` (docs, `AGENTS.md`, tests); no change to tools.
- Acceptance criteria: plan J005 acceptance: fails on a bare invocation, passes on the factory-root form, runs in the quality checks, tests cover both cases. Scope the match to a command that runs a factory tool (`node tools/...mjs`), not prose that merely names a `tools/` path; a fixture string in the test shows each case.
- Checks and expected evidence: the new test; `node tests/stale-statements.mjs .`; `node tests/release-package.mjs .`; `node tools/check-test-budgets.mjs`; `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none (a small static check with its own positive and negative cases).
- Methodology considered: isswf-tdd not selected: the check's own fixture cases are the regression; design principles not selected: no data shape or contract change.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the match catches `node tools/x.mjs` in any packaged skill file and does not flag prose or the factory-root form; registration complete (testTable, budget, manifest). Spec: plan J005 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 731efa3a1f09c71385b9e6844533ec4b1b90bf62
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `grep -rn "node tools/" .agents/skills/ | grep -v "<factory-root>"` at the base returns only `.agents/skills/isswf-setup/SKILL.md:120`. `tools/check-quality.mjs:94` refuses tests run by neither the quality run nor CI. `tools/check-test-budgets.mjs:71` measures a changed test listed in `testTable`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j005`, branch `i0094-j005`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j005`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
