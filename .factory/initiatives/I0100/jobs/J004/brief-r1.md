# Job brief

## Identity and authorization

- Job ID and brief revision: I0100 J004, r1
- Source issue or request: I0099 retrospective P4 (operator 2026-12-13, "ok crea 1 iniciativa para todo y adelante!").
- Trusted authorization reference: operator initiative start (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0100-j004` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: `isswf-worker` (S) on its `pi` selection through `tools/isswf-pi-launch.mjs` (background, 30-minute default). Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0100-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: after a launch, `isswf-pi-launch` copies its trace to `<git common dir>/isswf/pi-runs/<sessionId>.jsonl` (the Pi session ID it already reports), and `resolveRunUsage` resolves a `pi session=<id>` run from that file: reads, commands, edits, model, tokens, duration and finished, so the pane's Agents tab shows Pi reviewers and workers.
- Why this work is needed: operator 2026-12-13: the Agents tab shows nothing for I0099; Pi launches use `--no-session`, so `resolveRunUsage` returns `no-transcript` for every `pi session` run.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-pi-launch.mjs` (copy after the child ends; failure to copy never fails the launch), `tools/isswf-run-usage-core.mjs` (locate by the project's Git common dir, through the `fs` interface the pane passes; parse Pi `--mode json` events), `tests/isswf-pi-launch.mjs`, `tests/run-usage.mjs`, the run-usage and pi-launch paragraphs of `docs/en/operations.md` and `docs/es/operations.md`.
- Explicit exclusions: record format and `Run:` line unchanged; nothing is committed to Git; no pruning of old traces (document it); `--no-session` kept.
- Acceptance criteria: plan J004 acceptance. Works for a project that is a linked worktree (`.git` file pointing to `gitdir`, `commondir`) and on Windows paths; an absent trace stays `no-transcript`; an invalid session ID is `invalid-id`.
- Checks and expected evidence: `node tests/isswf-pi-launch.mjs .`, `node tests/run-usage.mjs .`, test budgets (`node tooling/quality/test-budgets.mjs`), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the new tests failing, then GREEN.
- Methodology considered: design principles not selected: a bounded change to one existing component.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/security.md` if trace contents or paths cross a trust boundary.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: the pane's `fs` interface only (no Node imports in the core), bounded reads as today. Spec: plan J004 acceptance; variants: main checkout, linked worktree, missing trace, invalid ID, a finished and an unfinished trace. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3379d4c4b0d035b1f728b1df0be130a8b8d86cc4
- Referenced input paths: `.factory/initiatives/I0100/plan.md`, `.factory/retrospectives/2026-12-13-i0099.md`
- Grounding or prior evidence: `resolveRunUsage` at `tools/isswf-run-usage-core.mjs:345` (pi session short-circuit at :348); `piTranscriptUsage` at :280 parses pi-subagents records, not `--mode json` events; launcher spawns Pi with `--no-session` and writes `--trace` (`tools/isswf-pi-launch.mjs:180`, `observed()` at :132 reads `sessionId`); stamps live under the Git common dir (`docs/en/operations.md` line ~431).
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0100-j004`, branch `i0100-j004`.
- Coordinator owns the plan and this brief; the implementer writes the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection in `.factory/dispatch-selection.json`.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0100-j004`.
- Finite cumulative actor/correction-call and cost limits: one implementer launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
