# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J011, r1
- Source issue or request: operator 2026-12-12, job size XS for trivial changes.
- Trusted authorization reference: operator conversation 2026-12-12, "para lo del XS tu planteamiento me parece correcto, esos serian XS (con la regla que propones) y el resto los seguimos considerando como S", recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j011` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J011-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: plans accept job size `XS`, and the coordinator skill states the XS rule: a change to one file of about 20 lines that changes no contract, permission or record format; the coordinator implements it itself without a worker, runs its focused checks and keeps one independent review round.
- Why this work is needed: one- or two-line jobs (I0094 J007 wording, J009 Spanish wording, the pane pin) cost a worker launch and correction rounds out of proportion to the change.
- Size: S.

## Scope and acceptance

- Included paths or behavior: the size validation in `tools/isswf-plan-core.mjs` and its test; `.agents/skills/isswf-coordinator/SKILL.md` where job sizes or worker dispatch are described; `GLOSSARY.md` and `GLOSSARY.es.md` if they define job sizes; `docs/en` and `docs/es` pages that list the sizes.
- Explicit exclusions: no change to sizes S, M or L or their budgets; the independent review stays required for XS.
- Acceptance criteria: plan J011 acceptance.
- Checks and expected evidence: `node tests/isswf-plan-core.mjs .` if it exists, else the test that covers plan sizes; `node tests/isswf-status.mjs .`; `node tools/check-test-budgets.mjs`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: one accepted value in an existing validator test.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the XS rule is stated once in its canonical place, en/es mirrored. Spec: plan J011 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c2dba3bcc3f7ef6d024f9703990e74e473761887
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-plan-core.mjs` validates job sizes.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j011`, branch `i0094-j011`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j011`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
