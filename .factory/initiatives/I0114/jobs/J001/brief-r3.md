# I0114 J001: Establish Pi panel capabilities

## Identity and authorization

- Brief ready for a bounded assessment. [Plan](../../plan.md), Decisions 2026-12-19: operator started I0114 through main, separate worktree per writer. S, no dependencies. A003: one Pi worker openai-codex/gpt-6.3-astra medium, subscription verified, 20 minutes, no retries or delegation. Coordinator reserves two corrections and three independent review rounds under plan limits.
- Operation ownership: worker owns only the assessment returned in its final report for A003. Coordinator retains records, review, branch, CI and integration. No production edits, commits, installs, global settings, remote operations, model calls from probes, provider traffic, real wake-ups or private session inspection.

## Objective

Revision 3 supersedes [r2](brief-r2.md) for the last correction. [A002](A002.md) split the entire root, narrowing the editor. Decisions 2026-12-20 require the original input dock below the split, always at 100% width. [A001](A001.md) established widget limitations. The operator approved private APIs for I0114 after identifying Gentle Shell. Compare a genuine reserved right column with that baseline. This is the second of two correction cycles, not a budget reset.

Determine whether Pi can reproduce the Claude Code pane without covering conversation text or changing authority. Give the operator a recommendation with evidence, not an implementation.

## Scope and acceptance

Compare persistent reserved space, responsive widths, focus and shortcuts, project and job views, live runs and last actions, usage/reset availability, timers and safe resumption. For each host and OS distinguish native observation, documented API, unsupported, denied and untested. Show wide and narrow terminal results with dimensions and sanitized synthetic data. Use isolated local PTY probes when safe; no real user input or existing sessions. Never substitute snapshots for interactive evidence. Report concrete missing probes, especially Windows, as blockers. Compare widget and optional interactive detail view against a sidebar; no overlay equivalence or product decision.

Use an isolated temporary extension and synthetic data outside the repository. No production edits. On Pi 1.10.0 inspect pi-tui/dist/tui-alt-screen.d.ts:44, tui-alt-screen.js:151-161,1468 and layout-node.js:1. The host owns layoutRoot; its node uses Symbol.for("@earendil-works/pi-tui/layout-node"). Probe the structure before use. Build an original reversible prototype, not a copy of Gentle Shell. Check wide fullscreen composition (only transcript narrower, visible right rail, unmodified full-width input dock below both), narrow and wide again, focus, draft, scrolling, toggling, missing internals and teardown. No overlay or replacement widget as success. Do not disturb another owner. Measure editor rule length with rail on/off, at narrow size and after resize. Verify text can traverse the column boundary, wrapping, draft, cursor, scroll and teardown. Preserve a minimal reproducible probe and sanitized observations in the final report or an identified private temporary folder. No host configuration changes outside disposable HOME. Include commands, versions, dimensions, and failure cases. Windows and interactive Claude evidence remain required for acceptance, not prerequisites for this independent Linux experiment.

## Independent review

Coordinator checks reproducibility, platform gaps and authority limits before J002. No behavioral RED or code review candidate in a report-only assessment.

## Flow

- Methodology considered:
  - isswf-writing: selected: human decision matrix with actionable differences.
  - isswf-interview: not selected: Decisions 2026-12-19 fix the comparison; defer layout choice.
  - researcher: not selected: assigned worker can inspect local host references directly.
  - planner: not selected: single bounded comparison, coordinator maps dependencies.
  - design principles: not selected: temporary feasibility experiment only; no production contract changes.
  - execution principles: not selected: no concurrent writers or retries.
  - verification principles: selected: label native probes separately from static evidence and give exact reproduction limits.
  - isswf-debug: not selected: capability study, no defect diagnosis.
  - isswf-tdd: not selected: no production change.
  - isswf-e2e: not selected: no automated journey suite.
  - isswf-security: not selected: no new access or changes to trust controls.
  - isswf-performance: not selected: no speed claim.
  - isswf-observability: not selected: no telemetry changes.
  - isswf-handoff: not selected: no delivery or review patch in this assessment.

## Inputs and bases

- Examined 5d1c9974e4e9cadc72d76b30cffbdf7a0878c5e8. Recheck at dispatch checkpoint. Memory and index: Engram project `isswf` and Codegraph available to coordinator; stale index for Pi extension, prefer direct source. Report child availability separately.
- Impact map: `tools/isswf-initiatives-pi-extension.mjs:29-31,125-145,231-253` caps, run rendering, trust and widget placement; `hooks/register.tsx:238,1270-1280,1410-1418,1502-1516` Claude state, navigation, title and usage. `tests/isswf-initiatives-pi.mjs:385-387,734-777` covers mode guards and refresh, not terminal geometry.
- Feasibility: Linux Pi 1.10.0 extensions.md:2960-2964 and tui.md:142-150 document widget placement and overlays, not a reserved column. Claude Code 2.1.346 installed. Windows native evidence not established; investigate existing native checks. A single assessment avoids implementing an unsupported sidebar. No fallback approved.
- Quality inventory: manifest current. `tools/check-quality.mjs:334-348,475` oxlint, Knip and conditional Bun build; focused test above; manual duplication review, no new detector. No build changes.

## Dependencies and ownership

Use checkpoint `.agents/roles/worker.md`, `.agents/skills/isswf-writing/SKILL.md`, its `references/human-documents.md` and `.agents/roles/references/verification-principles.md`. Report each resource consumed, how applied, missing inputs and consequences. Stop on checkout mismatch.

## Execution and checkpoints

One unit: return matrix and evidence with HEAD, methods, timings and pending decisions in final response, no repository writes. Run `node tests/isswf-initiatives-pi.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`. Full check deferred to initiative close. Coordinator retains report after cessation; missing native evidence blocks acceptance, not independent investigation.
