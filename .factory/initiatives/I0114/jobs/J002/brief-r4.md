# J002: Right-hand initiatives panel with full-width input

Revision 4: final correction 2 of 2. [A002](A002.md) stopped at quota after committing F1. Preserve and verify its existing pair; do not redo F1. Complete F2 from [V001](V001.md) with its own behavioral test-only RED and GREEN. Scope and acceptance unchanged. Use the clean records merge in the task as the exact base. The previous application evidence is incomplete: inspect F1 and report current evidence separately from historical observations. Return A003 in final text.

- F1: candidate tools/isswf-initiatives-pi-extension.mjs:142-200 and tools/isswf-runs-view-core.mjs:63-76,97-154 discard unreadable relevant run records. Distinguish missing, invalid, oversized and inaccessible evidence from a genuinely empty or finished set. Preserve other projects and director behavior. Minimal change to the shared reader permitted only if needed; tests/isswf-runs.mjs:2-14 covers its consumers.
- F2: candidate extension:378-408 narrow details compete with the dock. Account for available height and multiline draft growth, resize and focus. Reproduce in a short PTY against hidden-panel control, preserve native input space and ensure navigation cannot swallow keys for clipped detail. Test sufficient and insufficient space, including restoration.
- F3: Record F2 RED and GREEN as separate commits with command, failure line, reason and evidence. No retrospective reconstruction.

## Identity and authorization

- Brief ready. [Plan](../../plan.md), Decisions 2026-12-19 and 2026-12-20. Operator started I0114 through main, approved isolated private Pi layout access and full-width input and transferred native comparisons to J002 acceptance. M. [J001 findings](../J001/A003.md) establish Linux feasibility only.
- Operation ownership: one Pi worker openai-codex/gpt-6.3-astra medium, separate exclusive worktree, 30 minutes subscription only, local edits, tests and scoped commits only. Return report in final text. Coordinator owns records, up to two corrections, three independent reviews, initiative branch, PR, CI and integration. No worker push, install, new dependencies, global changes, provider probes, nested delegation or wake-ups.

## Objective

Show the current project, initiatives, jobs, progress, next step, blockers and live agents without making the operator leave the conversation or reducing the input width.

## Scope and acceptance

- Change the Pi initiatives extension, focused Pi-only helpers under tools if needed, relevant tests and equivalent English and Spain-Spanish guide sections. Keep existing entry point and package contract. No changes to guards, authority, Claude implementation, director behavior, workflows, settings or persisted state. J003 owns scheduling.
- In a compatible, active, trusted fullscreen Pi TUI place the real scroll view and reserved right rail side by side ABOVE the unchanged full-width input dock. No overlay, no duplicate bottom summary. The A003 32-column rail at 140+ columns is a tested starting point, not a mandated threshold. Keep narrow screens usable with reachable details. Preserve existing behavior when unsupported; explicitly report limitations. Never claim widget parity.
- Provide discoverable keyboard controls to toggle and navigate initiative/job details and live agents. Keep input, selection, scrolling, focus, resize and draft safe. Distinguish no runs, unavailable state and overflow. Show state, elapsed time and last action. Use project-scoped sources, bound untrusted text, avoid stale results across switches. No reads outside current trust gates. Preserve director and noninteractive modes. Avoid replacing a foreign layout, restore only an owned root, clean listeners/timers on reload/shutdown. No assumptions that a dependency can resolve in a bare Node import.
- Deliver the functional slice with focused tests and both guides. Before acceptance coordinator requires native Linux and Windows Pi and interactive Claude comparisons for wide/narrow screens, switching, focus, geometry, run display, usage/reset availability, timers and safe resumption. Worker should exercise available offline Pi PTYs with synthetic data, retain sanitized before/after captures and report remaining gaps. Never simulate native evidence or use credentials. Missing Windows or Claude evidence blocks acceptance, not independent implementation.

## Independent review

Exact stopped candidate Standards and Spec review required. Review private API changes, cross-project data exposure and focus recovery. No release or merge by worker.

## Flow

- Methodology considered:
  - isswf-writing: selected: show controls and limitations in paired guides.
  - isswf-interview: not selected: operator confirmed layout and gate in plan Decisions 2026-12-20.
  - researcher: not selected: J001 already established feasibility.
  - planner: not selected: coordinator mapped this one slice from J001.
  - design principles: selected: isolate private layout ownership from project data and describe state transitions.
  - execution principles: selected: lifecycle cleanup and refresh races need concrete assertions.
  - verification principles: selected: compare actual rendered dimensions and input with controlled data.
  - isswf-debug: not selected: enhancement, no diagnosed failure.
  - isswf-tdd: selected: existing Pi behavior harness supports regression tests.
  - isswf-e2e: not selected: focused PTY observations, no new journey suite.
  - isswf-security: selected: show trust gating and project isolation against stale or hostile records.
  - isswf-performance: not selected: no speed target.
  - isswf-observability: not selected: no telemetry changes.
  - isswf-handoff: selected: coordinator owns review coverage and delivery.

## Inputs and bases

- Examined 847944d7690f11b51af073bc1e80466e03dee3fe. Recheck at assigned checkpoint. Memory and index: Engram project `isswf` only and primary Codegraph available to coordinator. Index stale for extension; read current sources. Report child availability.
- Impact map: `tools/isswf-initiatives-pi-extension.mjs:97-145,186-253,276-380` summaries, latch, trust, director, queued refresh and lifecycle. `tools/isswf-snapshot-core.mjs:263-277` next step and blocker; `tools/isswf-runs-view-core.mjs:154-159,249` project index, activity and summary. `hooks/register.tsx:1270-1280,1410-1454,1502-1516` reference navigation and activity. `tests/isswf-initiatives-pi.mjs:128-174,385-387,734-777` behavior harness, `tests/initiative-retrospective.mjs:150-151` summary consumer. `package.json:58` extension discovery. `docs/en/installation.md:49,91` and Spanish mirror describe current UI.
- Feasibility: Pi 1.10.0 Linux A003 privately inspects pi-tui/dist/tui-alt-screen.js:151-161,1468 and layout-node.js:1. Protect unknown layouts. Locked test Pi 1.4.0 differs. Claude Code 2.1.311 interactive isolated startup requires login; Windows CI plugin tests are not geometry proof. Reuse existing compact behavior outside supported contexts, not as the requested sidebar. No changes to host installs.
- Quality inventory: verification manifest current. `tools/check-quality.mjs:334-348,475` oxlint, Knip, conditional Bun build. Existing tests below. Check duplication manually against snapshot/run helpers; no detector installation.

## Dependencies and ownership

Read pinned `.agents/roles/worker.md`, `.agents/roles/references/{code-quality,comments,design-principles,execution-principles,verification-principles,tdd}.md` and `.agents/skills/{isswf-writing,isswf-tdd,isswf-security}/SKILL.md` plus applicable references. Report consumption, missing inputs, deviations and concrete method/reference application with paths and observations. Coordinator uses isswf-handoff separately.

## Execution and checkpoints

One functional slice. First commit test-only behavioral RED against public extension behavior, verify actual failing assertion, then separate GREEN commit with implementation. Repeat per independent contract. Report SHA pairs, commands, failure line and why each new test detects a distinct loss. Cover full-width input, lifecycle/ownership, trust, switching, missing/overflow runs, navigation and narrow resize. Include guides and stale statement inventory if replacing a documented contract. Run `node tests/isswf-initiatives-pi.mjs .`, `node tests/isswf-runs.mjs .`, `node tests/initiative-retrospective.mjs .`, `node tests/initiative-snapshot.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`. Report timings, captures, changed paths, candidate and gaps. Full quality deferred to close; coordinator runs job tier. No automatic retries.

- Checks and expected evidence: `node tests/isswf-initiatives-pi.mjs .`, `node tests/isswf-runs.mjs .`, `node tests/initiative-retrospective.mjs .`, `node tests/initiative-snapshot.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`. All must pass on the candidate.

- Target codebase base (full Git SHA): 991a57d9e95dfbbef545248383c37d5cf8049831
