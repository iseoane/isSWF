# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J001, r1
- Source issue or request: I0102 pilot report and operator start of I0103 (2026-12-14).
- Trusted authorization reference: operator initiative start and reserved-path approval, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j001` in its worktree only; no package installs, no model calls in tests. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; reserved dispatch-guard paths approved by the operator for this job.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch`).
- Coordinator-assigned ID; do not reuse it: I0103-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; index predates the engine, use direct reads to confirm).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `node tools/isswf-dispatch.mjs` launches an isSWF role on Claude or Pi through acpx after the same refusal conditions the current launchers apply, and leaves a run record with the NDJSON stream and the resolved acpx and adapter versions.
- Why this work is needed: one delegation route for every host (I0102 report, `.factory/initiatives/I0102/pilot-report.md`); more agents later.
- Size: M.

## Scope and acceptance

- Included:
  - New `tools/isswf-dispatch-core.mjs` and CLI `tools/isswf-dispatch.mjs` (`--project <abs checkout> --agent <claude|pi> --role <isswf-worker|isswf-reviewer|isswf-researcher|isswf-planner> --task-file <abs> --record-dir <abs> --acpx <abs path to acpx cli.js> [--timeout-ms N]`).
  - A data table keyed by agent (not branches in code): acpx agent name, effort config option (`effort` for Claude, `thought_level` for Pi), and model/effort mapping from `dispatch-selection.json`. Adding an agent later is a table entry.
  - `tooling/host-tests`: acpx pinned exactly (installed by the operator before dispatch) and the new test in `.github/workflows/quality.yml` after the host-tests install step.
- Explicit exclusions: read-only enforcement (J002), bound evidence tools (J003), usage ledger (J004), end-user delivery and version policy (J005), changing coordinator guides or retiring launchers (J006, J007). Existing launchers keep working unchanged.
- Acceptance criteria:
  1. Before acpx starts, the command applies the dispatch-guard conditions through the existing `guardDispatch` (`tools/isswf-dispatch-guard-core.mjs`, as `tools/isswf-pi-launch.mjs:184-188` does): selection entry for the agent, plan parses with the job `in-progress`, brief tracked and committed at the checkpoint, full SHAs; plus the worker `checkout:`/`branch:` binding of `tools/isswf-pi-launch.mjs:176-181` and its refusal of a task carrying an isSWF tool refusal line (`:171-172`). A refusal throws a named `code`, starts no process and writes no record.
  2. It runs acpx with `node <acpx> --format json --cwd <checkout> --model <model> <agent> exec --config-option <effort option>=<effort>`, spawned with `shell: false` and the task on stdin or as a file, never through a shell string.
  3. It writes into `--record-dir` the NDJSON stream and a result JSON with status (`finished`, `failed`, `timeout`), stop reason, final assistant text, and the acpx version and the adapter `agentInfo` name and version observed in the stream.
  4. A timeout ends the acpx process tree and reports `timeout`.
  5. Tests (`tests/isswf-dispatch.mjs`) use the real acpx from `tooling/host-tests` against a stand-in ACP agent passed through acpx's `--agent` escape hatch, so no model is called; they cover each refusal, the argv and config options per agent, the record fields and the timeout. Paths are portable (Linux and Windows).
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-pi-launch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit before the production code, then GREEN.
- Methodology considered: design principles selected (new module boundary and an agent table meant to grow); execution principles selected (process lifetime, timeout, no orphan children); researcher not selected (I0102 already observed acpx behavior).
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance 1-5; Standards: project code and test standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c25a971eb188f51c0ce7f294e67295e0818e0a83
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`
- Grounding: `tools/isswf-pi-launch.mjs` `launch` (167-246: validation, selection, guard, spawn, timeout); `tools/isswf-dispatch-guard-core.mjs` `selectionEntry` (121-130), `checkReferences` (162-181), `guardDispatch`; observed acpx 0.26.0 stream shape in the pilot report (initialize result `agentInfo`, `session/set_config_option`, final `stopReason`).
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j001`, branch `i0103-j001`.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
