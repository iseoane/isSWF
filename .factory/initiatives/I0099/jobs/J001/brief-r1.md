# Job brief

## Identity and authorization

- Job ID and brief revision: I0099 J001, r1
- Source issue or request: I0098 retrospective P1 (operator 2026-12-13, "Ok").
- Trusted authorization reference: operator initiative start `/isswf:isswf-coordinator I0099` (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0099-j001` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS, dispatch.md "Write a change yourself"); no worker launch. Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0099-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the per-role default; isswf-writing for the docs.

## Objective

- Observable outcome: `tools/isswf-pi-launch.mjs` gives a worker launch a default timeout of 30 minutes, while the researcher and reviewer keep 9 minutes; `--timeout-ms` still overrides. The docs say a worker launch runs in a background Bash call (`run_in_background`), because 30 minutes exceeds the 600000 ms maximum of a foreground Bash call.
- Why this work is needed: retrospective F1: four worker launches on S/XS jobs timed out at 540 s after committing RED and GREEN but before writing the attempt record.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: default timeout per agent in `tools/isswf-pi-launch.mjs`; `tests/isswf-pi-launch.mjs`; `docs/en/operations.md` and `docs/es/operations.md` (task-file bullet, line 279); `.agents/hosts/claude-code.md` (Shape bullet, line 154); `tooling/quality/stale-statements.json` entry for the old "defaults to 9 minutes" statement.
- Explicit exclusions: `REVIEW_TIMEOUT_MS` (the evidence binding's Git timeout, not a launch limit); no change to kill grace, results or codes.
- Acceptance criteria: plan J001 acceptance: a worker launch without `--timeout-ms` uses 30 minutes; researcher and reviewer launches keep 9 minutes; an explicit `--timeout-ms` wins for every agent; a test asserts the launched record's `timeoutMs` per agent.
- Checks and expected evidence: `node tests/isswf-pi-launch.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the per-agent default test failing, then GREEN.
- Methodology considered: design principles not selected: one constant becomes a per-agent value; isswf-writing selected for the doc edits.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: one source for each default; docs in both languages agree with code. Spec: plan J001 acceptance; variants: worker, researcher and reviewer without `--timeout-ms`, any agent with it. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5f7591392522be48b58b9ab8e493d6c821f566df
- Referenced input paths: `.factory/initiatives/I0099/plan.md`, `.factory/retrospectives/2026-12-13-i0098.md`
- Grounding or prior evidence: one constant `DEFAULT_TIMEOUT_MS` at `tools/isswf-pi-launch.mjs:31` used by `launch()` at :150; the launched record carries `timeoutMs` at :181. The Bash tool states its 600000 ms maximum applies to a foreground command; `run_in_background` keeps running across turns.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0099-j001`, branch `i0099-j001`.
- Coordinator owns the plan, this brief and the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5); no child launch for implementation.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0099-j001`.
- Finite cumulative actor/correction-call and cost limits: one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
