# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J006, r1
- Source issue or request: I0102 pilot report and the operator start of I0103 (2026-12-14); operator "Ok adelante coordinador" of 2026-12-15 after J002-J005 closed.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`; reserved paths (hooks refusing raw acpx, dispatch-guard conditions) approved on 2026-12-14 ("Apruebo ya los tres").
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j006` in its worktree only; no package installs; live probes allowed: at most two short reviewer dispatches per agent (Claude, Pi) through `node tools/isswf-dispatch.mjs` on their current selections, each calling the git-evidence `identity` tool and reporting the result, outputs kept in the attempt record. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch` for the worker).
- Coordinator-assigned ID; do not reuse it: I0103-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001-J005, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-security, isswf-writing.

## Objective

- Observable outcome: a Claude or Pi coordinator delegates every role only through `isswf dispatch` (`tools/isswf-dispatch.mjs`); the coordinator skill and host guides say so; host hooks refuse a raw `acpx` call and the old launch routes; the bilingual guides and tests match.
- Why this work is needed: J001-J005 built the single route (read-only, bound evidence, usage, pinned acpx); until the coordinator uses it, the old per-host routes stay live and the route is not single.
- Size: M.

## Scope and acceptance

- Included:
  - Coordinator skill (`.agents/skills/isswf-coordinator/SKILL.md`) and host guides (`.agents/hosts/claude-code.md`, `.agents/hosts/claude-code-child.md`, `.agents/hosts/pi.md`): the dispatch step uses `isswf dispatch` with its agent, role, task file and record directory; remove instructions for the Agent-tool child dispatch, the `pi-subagents` `subagent` launch and `tools/isswf-pi-launch.mjs` as delegation routes (the code itself is removed in J007).
  - Hooks: the Claude dispatch guard (`tools/isswf-dispatch-guard-core.mjs`, wired by `hooks/register.tsx` and the plugin hooks) and the Pi guard extensions (`tools/isswf-dispatch-guard-pi-extension.mjs`, `tools/isswf-command-guard-pi-extension.mjs`) refuse a raw `acpx` command, an Agent-tool or `subagent` dispatch of an isSWF role, and `isswf-pi-launch`, each with a named reason pointing at `isswf dispatch`; `isswf dispatch` itself stays allowed.
  - `dispatch-selection.json` `routes` handling: decide and document how the `pi-launch` route value is treated once the launcher is no longer a route (refuse with a named code or ignore with a note); keep reading existing files without error.
  - Bilingual guides (`docs/en`, `docs/es`: operations, reference, architecture, installation where they describe delegation) updated with the same meaning; `GLOSSARY.md`/`GLOSSARY.es.md` only if a term changes.
  - J003 V005 F1/F2 (carried here): live Claude and Pi reviewer dispatches through `isswf dispatch` each call `identity` successfully; if deny-all refuses the MCP call on Claude, or the Pi evidence extension fails from a double load, fix it in `tools/isswf-dispatch-core.mjs` with a stand-in test.
- Explicit exclusions: deleting the old launchers, extensions and their tests (J007); native Windows runs (J008); package release.
- Acceptance criteria:
  1. The coordinator skill and the three host guides name `isswf dispatch` as the only delegation route for worker, reviewer, researcher and planner, with no remaining instruction to use the Agent tool, `subagent` or `isswf-pi-launch` for those roles.
  2. On Claude, the hook refuses a Bash `acpx …` call, an Agent-tool dispatch of an isSWF role and a `node …/isswf-pi-launch.mjs` call, each with a named reason; `node …/isswf-dispatch.mjs …` passes. On Pi, the guard extensions refuse the same three shapes (raw `acpx`, `subagent` of an isSWF role, `isswf-pi-launch`) and allow `isswf dispatch`. Tests cover each refusal and the allowed call on both hosts.
  3. English and Spanish guides describe the same single route; `node tooling/quality/check-docs.mjs` passes and stale statements about the old routes are recorded in `tooling/quality/stale-statements.json`.
  4. The live probes (permitted above) show `identity` returning the bound pair for a Claude reviewer and a Pi reviewer dispatched through `isswf dispatch`; any fix they need has a stand-in test.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-command-guard.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit for criterion 2 (each new refusal failing on behavior), then GREEN. isswf-security: state in the attempt record which delegation shapes are refused on each host and why none bypasses the route. isswf-writing: guides written for the operator and the coordinator, English and Spanish with the same meaning.
- Methodology considered: security selected (delegation is the authority boundary); writing selected (skill and guides are the main change); researcher not selected (the routes are known from J001-J005).
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`, `.agents/skills/isswf-writing/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code, test and documentation standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its current `claude` selection (Opus, medium; operator decision of 2026-12-15 while the Codex reviewer is limited), read-only, exact candidate from `isswf-review-prepare --host claude`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c54e31e5e2ac0224ce51a5bf656d868e7b2f6e08
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`, `.factory/initiatives/I0103/jobs/J003/V005.md`
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, no build step outside the release, dead code Knip, duplicated logic by review; full check passed at the target base on 2026-12-15.
- Grounding: `tools/isswf-dispatch-guard-core.mjs` (`LAUNCH_ROUTE` 15-17, `launchRoute` 48-50, refusal 139-144, 338); `tools/isswf-dispatch.mjs`; `tools/isswf-dispatch-core.mjs`; `tools/isswf-dispatch-guard-pi-extension.mjs`; `tools/isswf-command-guard-pi-extension.mjs`; `hooks/register.tsx`; `.agents/hosts/claude-code.md` (Pi launch 154-155), `.agents/hosts/pi.md` (`subagent` launch 67-120); J003 V005 F1/F2.
- Pending decisions: None. If a live probe shows a defect whose fix changes the route's security contract, the worker stops and reports it; the coordinator asks the operator.

## Dependencies and ownership

- Dependencies: J002, J003, J004, J005 (all merged into `initiative/I0103`).
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j006`, branch `i0103-j006`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
