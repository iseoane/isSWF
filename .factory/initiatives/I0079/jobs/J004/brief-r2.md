# Job brief J004 / r2

## Identity and authorization

- Source: I0079 plan; operator initiative-wide start 2026-12-03 ("Acabemos las iniciativas arrancadas") and "Y adelante con el i0079 j004" (2026-12-04).
- Authorization: implement and commit on the job branch; the coordinator pushes, opens the PR and merges after a passing review and green CI (REVIEW.md, initiative start grant). Risk MEDIUM: observe-only detection, no refusal.
- Target base: d2d35191 (main at dispatch; full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.
- r2 replaces r1: grounding, scope paths and current authorization added.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md). Observe mode only in this job: report, never refuse.

## Scope

- In:
  - A shared core `tools/isswf-memory-use-core.mjs` that, given the tools a session had available and the tool calls it made, reports whether Engram (`mcp__engram__*` / Pi equivalent) and Codegraph (`mcp__codegraph__*`, `codegraph` shell) were available but never called. Its test.
  - Claude: a coordinator turn-end and child subagent-stop report wired through the existing hook surfaces (`hooks/register.tsx` mod and/or `hooks/hooks.json` settings hooks, as `tools/isswf-compaction-claude-hook.mjs` does), printing a short note; no change to user-global settings.
  - Pi: the equivalent through a Pi extension in the style of `tools/isswf-*-pi-extension.mjs`, or name the host limit explicitly if Pi exposes no turn-end or child-stop event.
  - EN/ES operations guide entry describing the report and its observe mode.
- Out: enforce mode (a later job may add it); installing or configuring Engram/Codegraph; record-check rules (J003 did that); other jobs' scope.

## Grounding

- `tools/isswf-memory-check-core.mjs:155` `checkMemoryTools` reports per-host availability; reuse it, do not duplicate detection.
- `hooks/register.tsx:628-630`: the mod has a single unmatched `tool.call` hook shared by guards; add to it rather than registering a second one. `:295-296` explains when a settings hook is needed instead of a mod hook.
- `hooks/hooks.json` registers `SessionStart` settings hooks via `tools/isswf-compaction-claude-hook.mjs`; follow that pattern for `Stop`/`SubagentStop` if used.
- Pi extensions: `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-compaction-pi-extension.mjs`.
- Verification principles: detection needs a negative control (a session with no tool available reports nothing; one that called the tools reports nothing).

## Pending decisions

- None.

## Methodology considered

- isswf-tdd for the core.
- isswf-writing for the guides.

## Checks

- `node tests/<new core test>.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --tier job --project <checkout>`. Mind the per-test spawn budget in `tooling/quality/test-budgets.json`.
