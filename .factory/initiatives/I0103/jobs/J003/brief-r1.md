# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J003, r1
- Source issue or request: I0102 pilot report and the operator start of I0103 (2026-12-14); operator request of 2026-12-15 to prepare J002-J005 in parallel.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j003` in its worktree only; no package installs; live probes allowed: at most two short reviewer calls per agent (Claude `haiku`-class, Pi its selection) that call `identity` and report the result, outputs kept in the attempt record. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch`), as in J001.
- Coordinator-assigned ID; do not reuse it: I0103-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-security.

## Objective

- Observable outcome: a reviewer launched through `isswf dispatch` has the three git-evidence tools bound to the review's base and candidate on Claude and on Pi, and a reviewer launch whose bound tools cannot be supplied is refused.
- Why this work is needed: bound review is how the reviewer reads the exact candidate; I0102 probe 6 showed MCP reaches Claude but pi-acp does not wire MCP to Pi, so Pi needs its own extension route.
- Size: S.

## Scope and acceptance

- Included:
  - Reuse the binding builder of `tools/isswf-pi-launch.mjs` `reviewBindings` (`:57-93`, uses the dispatch guard's parsers and validates with `validateBinding`, `validateDiffBinding`, `validateContentBinding`) by moving it to a shared module both launchers import; no copy.
  - Claude: acpx `--mcp-config` with `tools/git-evidence-mcp.mjs` (format from probe 6: `mcpServers` array with `name`) carrying the bindings, so the tools appear as `isswf_git_evidence` in the session.
  - Pi: bindings through `PI_SUBAGENT_EXTENSION_BINDINGS` (read by `tools/git-evidence-pi-extension.mjs:10`) reaching the Pi process that pi-acp starts, with the evidence extension loaded there. Probe first whether acpx and pi-acp pass the environment through; record the evidence.
  - Non-reviewer launches remove an inherited `PI_SUBAGENT_EXTENSION_BINDINGS`, as `tools/isswf-pi-launch.mjs:204-206` does.
- Explicit exclusions: write denial (J002), usage (J004), version pinning (J005), guides and old launchers (J006, J007).
- Acceptance criteria:
  1. A reviewer launch builds the bindings from the review task before acpx starts; a binding the validators reject is refused with a named code (`binding-refused`) and no record.
  2. On Claude the acpx argv carries an MCP configuration for the git-evidence server with those bindings; on Pi the child environment carries them and the Pi side loads the evidence extension.
  3. A reviewer launch on an agent row with no bound-evidence route is refused with a named code before any process starts (test with a stand-in row).
  4. Tests in `tests/isswf-dispatch.mjs` cover 1-3 with the stand-in ACP agent (which can echo its MCP servers and environment) and no model; the live probe (permitted above) shows `identity` returning the bound pair on Claude and on Pi.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-pi-launch.mjs .`, `node tests/git-evidence-mcp.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit for criteria 1-3 failing on behavior, then GREEN; the shared-module move may be a separate refactor commit with `tests/isswf-pi-launch.mjs` passing unchanged. isswf-security: state in the attempt record what the bindings allow and that an inherited binding cannot reach a non-reviewer.
- Methodology considered: security selected (review evidence boundary); design principles selected (one binding builder for both launchers); researcher not selected (the pass-through question is a bounded probe the worker records).
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code and test standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4f7d154eb16be650d4f8f1145fe0d7156434d98b (`initiative/I0103` after J001).
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`, `.factory/initiatives/I0103/jobs/J001/brief-r1.md`
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, no build step outside the release, dead code Knip, duplicated logic by review; `isswf-verify --stale` reported nothing stale on 2026-12-15.
- Grounding: `tools/isswf-dispatch-core.mjs` `AGENTS` (13-16), spawn environment (298); `tools/isswf-pi-launch.mjs` `reviewBindings` (57-93) and environment handling (204-206); `tools/git-evidence-pi-extension.mjs:10`; `tools/git-evidence-mcp.mjs`; `.claude-plugin/plugin.json:25`; I0102 probe 6.
- Pending decisions: None. If neither acpx nor pi-acp passes the environment to Pi and no other binding route exists, the worker stops and reports it; the coordinator asks the operator.

## Dependencies and ownership

- Dependencies: J001 (merged). Runs in parallel with J002, J004 and J005; J002, J003 and J004 each edit `tools/isswf-dispatch-core.mjs` and `tests/isswf-dispatch.mjs`: keep changes local to new table fields and helpers to limit merge conflicts.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j003`, branch `i0103-j003`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges and resolves conflicts with the parallel jobs at merge time.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
