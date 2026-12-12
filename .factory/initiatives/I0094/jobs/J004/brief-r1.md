# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J004, r1
- Source issue or request: I0093 retrospective proposal, added to the I0094 plan (operator 2026-12-08).
- Trusted authorization reference: operator conversation 2026-12-12, "las mejoras propuestas de la retro añadelos a i0094 y la atacas" (initiative start), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j004` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`.
- Coordinator-assigned ID; do not reuse it: I0094-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: a review handoff whose `base..candidate` range contains merge commits carries, per merge, the output of `git show --remerge-diff <merge>` as a file named in the envelope, so a delta reviewer sees the conflict resolution apart from already reviewed work; a range with no merge adds nothing.
- Why this work is needed: a delta range that merges the base branch shows the whole merged diff, and the reviewer cannot tell the conflict resolution from reviewed work (I0093 retrospective).
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-handoff.mjs` (`writeHandoff`, shared by `reviewHandoff` and `codeReviewHandoff`): list merges with `git rev-list --merges base..candidate`; write each remerge diff write-once beside the diff file and record path, merge SHA, byte size and sha256 in the envelope (for example `remergeDiffs: [...]`); add a prompt line per file only if the dispatch guard ignores unknown lines (check `promptLines` consumers; otherwise keep it in the envelope only). Tests in `tests/isswf-handoff.mjs` with a fixture that merges a branch with a resolved conflict; docs: `.agents/skills/isswf-handoff/SKILL.md` and the en/es guide section that describes the handoff envelope, if any.
- Explicit exclusions: the dispatch guard and plugin digest checks (unless the new envelope field makes them refuse, which the test must show it does not); review-prepare.
- Acceptance criteria: plan J004 acceptance: the handoff lists a remerge diff per merge commit in the range and none when there is no merge; Git versions without `--remerge-diff` (before 2.36) refuse with a clear code rather than writing a wrong file; tests run on Linux and Windows CI; docs en/es.
- Checks and expected evidence: `node tests/isswf-handoff.mjs .`; `node tests/isswf-review-prepare.mjs .`; `node tests/isswf-dispatch-guard.mjs .`; `node tools/check-test-budgets.mjs` (raise a budget only with the measured count); `node tests/fixture-repositories.mjs .`; `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: per-case assertions in the existing handoff test cover it; design principles: an additive envelope field keeps existing consumers valid.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: write-once files and digests like the main diff, no output for a merge-free range, Windows paths. Spec: plan J004 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c4c7f5e8e367ea255f9e8bc92ec1c3b1a82e78b3
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-handoff.mjs:60` reviewHandoff validates and calls `writeHandoff`, which writes the exact diff and the `isswf.handoff/1` envelope; `writeOnce` (line 51) refuses differing bytes with `handoff-exists`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j004`, branch `i0094-j004`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection (`nan/deepseek-v4-flash`/`high`) through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j004`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
