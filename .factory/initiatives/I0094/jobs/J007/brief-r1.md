# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J007, r1
- Source issue or request: I0095 retrospective P1, added to the I0094 plan (operator 2026-12-12).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j007` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J007-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: `isswf-review-prepare prepare` creates (or reuses) a detached worktree at the candidate and adds a prompt line naming it, so an Agent-tool reviewer reads files at the exact candidate.
- Why this work is needed: Agent-tool reviewers read the coordinator's checkout, which may not be at the candidate (I0095 retrospective P1).
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-review-prepare.mjs` (new behaviour, selected by default or by a flag such as `--worktree <abs path>`; the worker chooses and documents it); a prompt line such as `candidate-worktree: <abs path>`; reuse when the path is already a worktree whose HEAD is the candidate; refusal with a clear code when the path exists at another commit or is not a worktree; no record is created on refusal (keep the existing "refusals run before the record" order). Tests in `tests/isswf-review-prepare.mjs`; docs in `.agents/skills/isswf-handoff/SKILL.md` (prompt line and removal with `git worktree remove`) and the matching en/es guide if one describes prepare.
- Explicit exclusions: the dispatch guard and the plugin; Pi reviewer path; the handoff format.
- Acceptance criteria: plan J007 acceptance: the prompt lines name a detached worktree whose HEAD is the candidate; an existing one at the same candidate is reused and one at another commit is refused; how it is removed is documented; tests on Linux and Windows CI; docs en/es.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`; `node tests/isswf-handoff.mjs .`; `node tooling/quality/check-test-budgets.mjs` (budget for `tests/isswf-review-prepare.mjs` is 340; raise only with the measured count); `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: new per-case assertions in the existing test cover it; design principles: refusal before record creation is the existing contract.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: refusal before any record is created, Windows paths, no leftover worktree in tests. Spec: plan J007 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5979e5276bcc1a94c083f98bebedad363033ac11
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-review-prepare.mjs:36` prepareReview resolves the SHAs, calls `reviewHandoff`, then `createRecord`, and returns `promptLines` (line 60).
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j007`, branch `i0094-j007`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j007`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
