# Job brief

## Identity and authorization

- Job ID and brief revision: I0102 J001, r1
- Source issue or request: operator conversation 2026-12-14 (acpx question, then "adelante con el piloto").
- Trusted authorization reference: operator start recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; records on branch `i0102-j001`; push and a records-only PR to `main`. Model calls limited to short probe prompts. No change to delegation code, guards, host settings or global installs.
- Operation ownership: coordinator inline; no child launch (operator: research it yourself).
- Coordinator-assigned ID; do not reuse it: I0102-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-writing.

## Objective

- Observable outcome: a pilot report with observed acpx behavior for Claude and Pi, and an estimate of the final project.
- Why this work is needed: delegation is implemented separately per host; the operator wants to know whether one agent-neutral CLI can replace it, first for Claude and Pi, later for more agents.
- Size: S.

## Scope and acceptance

- Included: probes from a scratchpad install (`/tmp/claude-1000/s/654195536926/scratchpad/acpx-pilot`); `pilot-report.md`.
- Explicit exclusions: implementation, guard changes, Windows run (operator-run, pending).
- Acceptance criteria: plan J001 acceptance.
- Checks: `node tools/isswf-status.mjs --project <worktree> --initiative I0102`, `node tooling/quality/check-docs.mjs`, `git diff --check`.
- Methodology considered: researcher not selected: the operator asked the coordinator to research directly. Design principles applied in the estimate (contracts and module boundaries). isswf-writing applied to the report.

## Independent review

- Required: no: a research record with no code or contract change; the operator reviews it before any planning decision.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 8815c094ed4c48bbf6d9e150a657d2d1df15bf2a
- Pending decisions: listed in the report.

## Dependencies and ownership

- Exclusive writable checkout: `/home/iseoane/Work/isSWF-worktrees/i0102-j001`, branch `i0102-j001`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5).
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0102-j001`.
- Integration decision: awaiting the operator (no review, so no merge under the initiative start).
