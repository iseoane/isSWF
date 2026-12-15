# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J007, r1
- Source issue or request: I0102 pilot report removal list (job 7) and the operator start of I0103 (2026-12-14); operator "ok vamos a por el J007" of 2026-12-15 after J006 closed.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j007` in its worktree only; no package installs, no live model dispatches. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection, dispatched by the coordinator through `node tools/isswf-dispatch.mjs` run from the job worktree (the single route of J006).
- Coordinator-assigned ID; do not reuse it: I0103-J007-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001-J006, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-security, isswf-writing.

## Objective

- Observable outcome: the code, tests, manifests and guide sections that only served the retired delegation routes are gone; `isswf dispatch` and the kept Pi pieces still work; the full check passes.
- Why this work is needed: J006 made `isswf dispatch` the only route; the old launchers and their machinery are now dead weight and a second route by omission.
- Size: M.

## Scope and acceptance

- Included, each removed only after `rg`/Codegraph shows no remaining caller outside the removed set (record the search per item):
  - `tools/isswf-pi-launch.mjs`; `tools/isswf-review-launch.mjs` and `.agents/hosts/claude-code-review-launch.md` (V001 F5 of J006), with the Review-row link in `.agents/hosts/claude-code-child.md`; `tools/isswf-parallel-workers*.mjs`.
  - Claude subagent definitions `agents/isswf-*.md` and the Agent-tool sections of `.agents/hosts/claude-code*.md`; the plugin manifest entries that list them.
  - The `pi-subagents` prerequisite and `pi.subagents.agents` in `package.json`, and Pi guide sections about `subagent` launches.
  - Dispatch-guard hook entry points whose only job was guarding Agent/`subagent` calls, only where their conditions now live in `isswf dispatch`; the refusals J006 added (Agent/`subagent` of isSWF roles, raw `acpx`, `isswf-pi-launch`, `claude -p` review launcher if still present) must remain enforced by some hook. Keep the compaction assignment memory only if something still feeds it; otherwise remove it with its docs.
  - `tools/token-native-claude*.mjs` if Claude usage now comes only from the acpx stream.
  - `routes` in `dispatch-selection.json` (reading an old file with `routes` must not fail: ignore with a note) and the `.factory/dispatch-selection.json` of this checkout.
  - Their tests, test budgets, knip/package allowlists, stale-statement entries for retired wordings, and bilingual guide sections (`docs/en`, `docs/es`), with the same meaning.
- Kept: `tools/pi-jsonl-projection.mjs`; the Pi read-only and git-evidence extensions; `isswf dispatch` and its guards.
- Explicit exclusions: native Windows runs (J008); package release; legacy records under `.factory/initiatives/` (historical, unchanged).
- Acceptance criteria:
  1. Every item above is removed or kept with a recorded reason and the caller search that justifies it.
  2. The J006 refusals still hold on both hosts with tests (Agent/`subagent` of isSWF roles, raw `acpx`, retired launchers); `isswf dispatch` passes.
  3. English and Spanish guides no longer describe removed routes; `node tooling/quality/check-docs.mjs` passes; retired wordings are in `tooling/quality/stale-statements.json`.
  4. `node tools/check-quality.mjs` passes (full check, packaging touched).
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-command-guard.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/check-quality.mjs`; wall-clock time of each.
- Selected methods and required evidence: isswf-security: state which delegation shapes stay refused on each host after the removals and why none reopens. isswf-writing: guides en/es same meaning. TDD not selected (removal; existing refusal tests are the guard, keep them green).
- Methodology considered: security selected (hook removal can reopen a route); writing selected; researcher not selected.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-security/SKILL.md`, `.agents/skills/isswf-writing/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code, test and documentation standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `claude` selection (Opus, medium) through `isswf dispatch`, read-only, exact candidate from `isswf-review-prepare --host claude` with a dedicated `--out`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 962d76c975811b4b345854f55877a69130f0ebe6
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`, `.factory/initiatives/I0103/jobs/J006/V001.md` (F3, F5)
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, dead code Knip; job-tier stamps passed on J006.
- Grounding: I0102 pilot-report.md job 7 row; J006 V001 F3 (parallel ledger, assignment memory) and F5 (`claude -p` launcher).
- Pending decisions: None. If removing an item would weaken a refusal or needs a product choice, the worker stops and reports it.

## Dependencies and ownership

- Dependencies: J006 (merged into `initiative/I0103`).
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j007`, branch `i0103-j007`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json` (nan/glm5.3-flash, high).
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
