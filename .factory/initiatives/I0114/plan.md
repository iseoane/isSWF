# I0114: Pi and Claude Code initiatives panel parity

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-19: The operator reported that Pi lacks a sidebar, project identity, AutoWakeUp and visible subagent information. Asked whether to prepare a new initiative for full parity with Claude Code, the operator agreed. Preparation only; no implementation, provider call or change to wake-up policy is authorized.
- 2026-12-19: Baseline: `tools/isswf-initiatives-pi-extension.mjs` uses `setWidget` below the editor, nine lines and up to three live or orphaned indexed dispatches with their last action. `hooks/register.tsx` provides the Claude pane, project title and optional AutoWakeUp. Pi 1.10.0 documents overlays, not a reserved side column. A floating overlay that obscures the conversation is not a sidebar. Use current host evidence rather than assuming I0047's constraints still apply.

- 2026-12-19: The operator subsequently started I0114 conditional on I0110 reaching main. For each I0114 worker dispatch use Pi with `Override: model=openai-codex/gpt-6.3-astra effort=medium` after checking availability, without altering global settings. No substitution.

- 2026-12-19: The condition is met. I0110/J001 [PR #83](https://github.com/iseoane/isSWF/pull/83), initiative/I0110 at a5fa236be5878b94535d3f9cd3c18ef4f58f5e35 from f4029065f6d1192568c3f530e2aaac84e6d355f8, merged into main at 7ae5f95f6d2ba38e9350a5de2ce4193c845484a9. Close verification passed 90/90. V001 and V002 finished and were consumed; no active writer. No I0110 budget is transferred.
- 2026-12-19: Start J001 under the operator's conditional initiative start. Main baseline before the start record: dfb51bfc3cf778adcdef6ae609e4fbf7ed959286. All I0114 calls, review rounds and correction cycles unspent; no actor launched. Use one Pi worker for J001, up to three review rounds and two correction cycles per unit within the project limits, subscription only. Resolve finite time limits and binding before launch. Pi lists openai-codex/gpt-6.3-astra with thinking support; confirm medium and actual route before dispatch. No global selection change or package installation.

## J001

- Status: in-progress
- Size: S, bounded native capability and UX comparison.
- Objective: Establish which Claude panel interactions and wake-up signals Pi can support on Linux and Windows without private APIs or changing global settings.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: In fresh Pi coordinator context, reconcile this plan with `isswf-status`, read recovery, planning, brief, dispatch and Pi guidance and prepare `jobs/J001/brief-r1.md` (not yet pinned). Verify supported UI and timer APIs from the current host docs and examples, native Linux and Windows evidence routes, project trust and the approved worker selection. Compare the real terminal with Claude Code, then present unavoidable differences for decision. No layout or provider fallback has been approved.

### Acceptance

- Provide a capability matrix with native evidence for persistent reserved space, width changes, focus, shortcuts, project and job views, live runs, usage/reset availability, timers and safe resumption. Distinguish unsupported signals from missing permissions. Demonstrate layout on wide and narrow terminals; do not treat an overlay as equivalent without operator acceptance.

## J002

- Status: pending
- Size: M, interactive layout and shared project data across two native platforms.
- Objective: Show the active project, initiative and job cards, status, next step and live subagents in Pi with Claude-equivalent navigation and a usable narrow view.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Use the verified layout and interaction decisions from J001.

### Acceptance

- Keep chat and editor usable during input, scrolling, resize and panel toggling. Show current project identity, meaningful progress and blockers, subagent state, elapsed time and last action. Distinguish no live runs, unavailable evidence and overflow; never show another project's runs.
- Compare captures and native checks on Linux and Windows with Claude Code, including project switching and narrow screens. Preserve trusted-project gating and the separate director view. Update both language guides.

## J003

- Status: pending
- Size: M, opt-in scheduling with provider-specific state and recovery checks.
- Objective: Provide the Claude AutoWakeUp experience in Pi where reliable usage and reset data and a supported wake-up mechanism exist.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Establish provider support and explicit activation semantics from J001; resolve any parity gap with the operator.

### Acceptance

- Default off. Show switch state, expected local wake time and missing data explicitly. Use Claude's threshold and reset delay as the reference. Never infer authorization from a timer, memory or a plan. Do not schedule from unknown data or without eligible work.
- Exercise cancellation, session or project changes, stale data, duplicate notifications and one-shot behavior on Linux and Windows. Verify no regression in Claude Code and document supported providers and limitations in both languages.
