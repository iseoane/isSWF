# I0114: Pi and Claude Code initiatives panel parity

Type: enhancement

Integration: initiative-branch

## Decisions

- Operator 2026-12-20: retrospective accepted. It runs jointly with the I0117 retrospective ("dejemos la retrospectiva de I0117 y la hacemos conjunta con la de la I0114"); record `.factory/retrospectives/2026-12-20-i0117-i0114.md`.
- 2026-12-20: Do you authorize the remaining J003 correction and one additional independent Pi review (15 minutes, same model and subscription)? Operator, to the Claude Code coordinator that took over I0114 from Pi: "si! y te amplio ese turno si es necesario" (yes, and the review round may be extended if needed). Grants A003 and V003; before A003 the coordinator reassesses whether Pi offers a safe turn-start boundary, and disables unsupported delivery if not.
- 2026-12-20: The first A003 dispatch (Pi, openai-codex/gpt-6.3-astra) failed before any work with "Codex error: The usage limit has been reached". The coordinator offered waiting for the Codex reset, or an A003 by a Claude (sonnet) worker now with V003 kept on Pi GPT-6.2 Sol once Codex quota returns; the operator answered "2".
- 2026-12-20: Operator: "no dejes nada para Pi, lo hacemos todo nosotros coordinador". V003 is dispatched by the Claude Code coordinator to a Claude reviewer (isswf-reviewer, opus), independent of the sonnet worker, instead of Pi GPT-6.2 Sol; the rest of I0114 runs from this coordinator. The quota stop, V001 and V002 consumed all three calls. V002 failed on mixed verdicts, a late turn-start race and failed Codex events. Recommend correcting all three and requiring a safe turn boundary; otherwise leave J003 unmerged. No automatic retry.

- 2026-12-19: The operator reported that Pi lacks a sidebar, project identity, AutoWakeUp and visible subagent information. Asked whether to prepare a new initiative for full parity with Claude Code, the operator agreed. Preparation only; no implementation, provider call or change to wake-up policy is authorized.
- 2026-12-19: Baseline: `tools/isswf-initiatives-pi-extension.mjs` uses `setWidget` below the editor, nine lines and up to three live or orphaned indexed dispatches with their last action. `hooks/register.tsx` provides the Claude pane, project title and optional AutoWakeUp. Pi 1.10.0 documents overlays, not a reserved side column. A floating overlay that obscures the conversation is not a sidebar. Use current host evidence rather than assuming I0047's constraints still apply.

- 2026-12-19: The operator subsequently started I0114 conditional on I0110 reaching main. For each I0114 worker dispatch use Pi with `Override: model=openai-codex/gpt-6.3-astra effort=medium` after checking availability, without altering global settings. No substitution.

- 2026-12-19: The condition is met. I0110/J001 [PR #83](https://github.com/iseoane/isSWF/pull/83), initiative/I0110 at 7006e50e0938650f4dd3f8517aed05a32a6265cc from c778b6cfeb2d1d3159191a30169242ef9064a6b2, merged into main at fec1bc693c1b672af9e6e382efd18b36ce70f5b3. Close verification passed 90/90. V001 and V002 finished and were consumed; no active writer. No I0110 budget is transferred.
- 2026-12-19: Start J001 under the operator's conditional initiative start. Main baseline before the start record: 3dd11b6c39b67b37b0f06a186f2b6d5f09e6dfc6. All I0114 calls, review rounds and correction cycles unspent; no actor launched. Use one Pi worker for J001, up to three review rounds and two correction cycles per unit within the project limits, subscription only. Resolve finite time limits and binding before launch. Pi lists openai-codex/gpt-6.3-astra with thinking support; confirm medium and actual route before dispatch. No global selection change or package installation.

- 2026-12-19: The operator reconfirmed delivery through main with Pi openai-codex/gpt-6.3-astra medium. Published initiative/I0114 from 7aca871cedcf48d614799a2f1b9d9f3336b818b0. No I0114 PR, attempt or worker at reconciliation. A001 is unused. J001 budget: one initial worker and at most two corrections, 20 minutes each, three independent reviews at most, 15 minutes each, subscription only. No fallback.
- 2026-12-19: For I0114, use a separate worktree per writer (recommended) or a shared checkout with sequential writers on a dedicated branch? Answer 2026-12-19: the operator explicitly approved a separate worktree per writer for all I0114 jobs. Project setup lines 12 and 62 settle location only; the setup skill line 100 requires a separate policy choice. The dispatcher supplies checkout via --cwd and process cwd (tools/isswf-dispatch-core.mjs:1424,1459); verify branch and checkout before edits. Separate worktrees protect main and isolate the candidate from coordinator records.

- 2026-12-19: The operator requires a reserved right sidebar, not the bottom widget, and identified Gentle Shell. [Gentle Shell layout](https://github.com/Gentleman-Programming/gentle-shell/blob/30d2d0c2587b887bcd3315e550af127abf0fa7a7/lib/shell-sidebar-layout.ts#L9-L22) uses fullscreen internals and a 140-column breakpoint. Pi 1.10.0 pi-tui/dist/tui-alt-screen.d.ts:44 declares layoutRoot private; layout-node.js:1 still defines the symbol. This is a feasibility lead, not verified compatibility. May I0114 prototype a right sidebar using private Pi fullscreen layout APIs, isolated behind compatibility checks, rather than keep the public-API-only constraint? Answer 2026-12-19: approved for I0114. Material revision 1: a reversible experiment, no global changes or silent fallback. Public-only retains the original boundary but no equivalent sidebar has been demonstrated.

- 2026-12-20: The operator requested and confirmed a full-width message editor below the conversation and right sidebar. Material revision 2: only the transcript shares its width with the rail. A002 proved a reserved column but narrowed the editor to 128 of 160 columns. A003 uses the second and final correction cycle, not a budget reset. No production edits or alternative layout approved by this experiment.

- 2026-12-20: Isolated Claude Code 2.1.311 from the locked host tests, Linux tmux 160×36 with disposable HOME and the source plugin, stopped at login before the pane could open. No account used. The repository has zero self-hosted GitHub runners. The hosted Windows quality matrix runs plugin checks, not interactive captures. May J002 start on the verified Linux Pi layout while keeping native Windows and interactive Claude comparisons mandatory before J002 acceptance and integration? Answer 2026-12-20: approved. Material revision 3: move the comparison gate to the working implementation, preserving it before integration. Alternative: retain J001 gate and supply native test sessions first. No additional J001 correction cycles.

- 2026-12-20: Start J002 under the current initiative authorization through main, with the approved private fullscreen approach and full-width dock. J001 handoff: A003 proved layout in isolated Linux Pi 1.10.0, not parity; retain native comparisons before acceptance. One exclusive Pi worker, up to two corrections and three independent review rounds, 30 min per writer and 15 min per review, subscription only. No global setting changes. Coordinator owns delivery.

- 2026-12-20: Operator explicitly resumed I0114 after the quota stop. A002 ceased with F1 retained at 9e93ce0a; no concurrent writer. A003 uses the remaining correction cycle (2/2), Pi openai-codex/gpt-6.3-astra medium, subscription and model readiness confirmed, remaining quota unknown. No substitution, retry or budget reset. Review V002 pending.

- 2026-12-20: Native access request: can the operator provide native Windows Pi and authenticated Claude Code sessions on Linux and Windows, or equivalent sanitized observations on the exact candidate? Local disposable Claude stopped at login; existing Windows CI has no interactive pane exercise. No credentials requested. Pending; keep the agreed J002 gate.

- 2026-12-20: Operator requested Claude and Codex AutoWakeUp in Pi and moved all Windows-specific comparisons to [I0115](../I0115/plan.md). This supersedes earlier Windows gates, not shared portability or required CI. No Windows parity claim. Replan before revision 4: J002 source is reviewed, frozen at 0fbf6836d488a16fb557364805b831fba65ecbc1; its Linux Claude comparison still gates integration. J003 needs this source, not a closed J002. Develop from the reviewed candidate plus records, separately, then integrate in order. New provider parsing and lifecycle logic stay in the Pi extension, not authority code. No new J002 calls or reset of budgets. J003: one Pi Astra medium worker, two correction cycles at most, 30 min each including the initial worker per call, up to three independent 15 min reviews, subscription only. No live Anthropic use in Pi, credential access, settings change or real wake test. Only opt-in reconciliation, never execution authority.

- 2026-12-20: Operator explicitly authorized using the signed-in Claude Code session on Linux. On 0fbf6836 the coordinator observed Claude 2.1.346 in a separate network-isolated terminal, source plugin enabled: right pane and full-width draft at 160×36, responsive pane at 80×24 and 48×9, draft intact on return, AutoWakeUp off. The source plugin showed distinct titles and initiative lists in a second project context. No real model turn or wake. Sanitized observations in tooling/.local/I0114/J002/native-0fbf6836/.
- 2026-12-20: J003 review dispatch a9c877c1-2092-4296-9aa9-f367ad0b13ba stopped at Codex quota, no report or verdict. The operator instructed continuation after cessation. Use second of three allowed review calls for the same unfilled V001, unchanged review range, same selected Pi reviewer and effort. No reset. The primary checkout advanced with other initiatives, without changing this assignment, role selection or reviewed pair.

- 2026-12-20: Do you approve the J002 quality change adding two superseded sidebar statements to tooling/quality/stale-statements.json for integration? Operator approved J002 integration on 2026-12-20 for 0fbf6836, including both inventory additions. Integration previously refused before any merge: V002 passed but did not name the quality flag. The only quality delta adds the old English and Spanish no-side-pane claims to the detection inventory. Recommend approval, otherwise leave unmerged.

- 2026-12-20: Do you approve the J003 quality change adding four superseded AutoWakeUp statements (English and Spanish) to tooling/quality/stale-statements.json for integration? Operator approved J003 integration on 2026-12-20 for a063f54fcae5770cad0802fdda63643b68ed6e1b: "Ok integra". The only quality delta adds the old no-model-call and no-panel-controls claims to the detection inventory; V003 and V004 passed.

## J001

- Status: completed
- Size: S, bounded native capability and UX comparison.
- Objective: Establish which Claude panel interactions and wake-up signals Pi can support on Linux and Windows with an isolated, compatibility-checked private fullscreen adapter and no global changes.
- Depends on: None
- Brief: [brief-r3.md](jobs/J001/brief-r3.md)
- Blocker: None.
- Next step: Carry native Windows and interactive Claude comparisons into J002 acceptance before integration. No production code was delivered by this assessment.

### Acceptance

- Provide a capability matrix with Linux Pi native evidence and explicit gaps for Windows and interactive Claude Code (native comparisons deferred to J002 by Decisions 2026-12-20) for persistent reserved space, width changes, focus, shortcuts, project and job views, live runs, usage/reset availability, timers and safe resumption. Distinguish unsupported signals from missing permissions. Demonstrate layout on wide and narrow terminals; do not treat an overlay as equivalent without operator acceptance.

### Grounding

- Linux, Pi 1.10.0 and Claude Code 2.1.346. Pi extensions.md:2960-2964 documents above/below-editor widgets; tui.md:142-150 describes overlays drawn above content and focus handling, not reserved columns. Compare tools/isswf-initiatives-pi-extension.mjs:29-31,125-145,231-253 with hooks/register.tsx:238,1418. Native width, Windows and wake-up evidence still pending.
- Baseline `node tests/isswf-initiatives-pi.mjs .` passed (1.4 s), including trust and mode gates, refresh and timers. Not a real terminal comparison. Verification manifest current; tools/check-quality.mjs:334-348,475 identifies oxlint, Knip and conditional Bun build; inspect duplication manually for this assessment. Full check deferred to close.

### Evidence

- [A003](jobs/J001/A003.md): Linux Pi 1.10.0 fullscreen reserved a right column without narrowing the editor. Coordinator remeasured both editor rules from the PTY snapshots. No production changes. Native host and platform parity not established.

## J002

- Status: completed
- Size: M, interactive layout and shared project data across two native platforms.
- Objective: Show the active project, initiative and job cards, status, next step and live subagents in Pi with Claude-equivalent navigation and a usable narrow view.
- Depends on: J001
- Brief: [brief-r4.md](jobs/J002/brief-r4.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Reserve the right column beside the transcript only. Keep the editor at full terminal width. Keep chat and editor usable during input, scrolling, resize and panel toggling. Show current project identity, meaningful progress and blockers, subagent state, elapsed time and last action. Distinguish no live runs, unavailable evidence and overflow; never show another project's runs.
- Before accepting or integrating J002, complete the J001 Linux capability matrix with native Pi and interactive Claude Code comparisons including geometry, focus, usage/reset availability, timers and safe resumption. Compare captures and native checks on Linux with Claude Code, including project switching and narrow screens. Preserve trusted-project gating and the separate director view. Update both language guides.

### Evidence

- [A002](jobs/J002/A002.md) and [A003](jobs/J002/A003.md) corrected missing evidence and narrow dock allocation. [V002](jobs/J002/V002.md) Standards pass, Spec pass, aggregate pass for the source delta through 0fbf6836d488a16fb557364805b831fba65ecbc1. Coordinator job tier passed 35 checks (184.002 s); seven replay checks passed. F2 supplemental RED/GREEN replay 2.521 s. Linux Pi 1.10.0 captures verified by worker; native comparisons still gate acceptance. Full quality deferred to close.

- 2026-12-20 Linux comparison at 0fbf6836: Claude 2.1.346 in network-isolated native terminals rendered the source plugin with distinct project titles, initiative lists, live reviewer summary and AutoWakeUp off. Editor text survived 160×36, 80×24, 48×9 and return. Pi 1.10.0 preserved its full-width editor and released arrows when short. Native project changes via separate launches with a shared disposable home (alpha → beta → alpha) showed the correct project and no stale cards. Same-session race coverage is synthetic. See tooling/.local/I0114/J002/native-0fbf6836/. Pi timer refresh and controls were exercised offline (A001, A003); Claude hook tests cover timing and cancellation. Neither host supplied live reset data to this offline comparison and no live wake was requested. Claude availability depends on its session usage window; Pi scheduling is J003. Windows deferred to I0115. V002 medium risk accepted for the reviewed job under operator initiative start, with private interface fallback and a reversible source change.
- V002 pass, 35 job checks, Linux native comparison accepted; approval recorded in 1f606eca. Plan check-docs 0.302 s.
- merge risk: medium (V002)

## J003

- Status: completed
- Size: M, opt-in scheduling with provider-specific state and recovery checks.
- Objective: Provide opt-in AutoWakeUp in Pi for Claude (Anthropic) and OpenAI Codex including Astra using trustworthy five-hour quota signals, at reset plus five minutes.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

- [A002](jobs/J003/A002.md) at 7de33c82: job tier 35 passed, 55 outside selection. Review preparation 14.699 s; supplemental replay of seven correction pairs in Git archives 31.984 s, each assertion failed then passed. [V002](jobs/J003/V002.md) failed Standards and Spec, S1–S3 blocking. Review budget 3/3 spent.

### Evidence

- [A003](jobs/J003/A003.md) (Claude sonnet worker after the Codex quota stop) corrected V002 S1-S3 with three RED/GREEN pairs, replayed at review preparation (each RED an assertion failure, each GREEN passed). Installed Pi 1.10.0 S2 test: unchanged wake 1 provider request, each changed condition 0. [V003](jobs/J003/V003.md) (Claude opus) pass at 9d9a7e939d1da7296d7a011777697638acf3ac3e; [V004](jobs/J003/V004.md) delta pass at 5eff1ccc02a2d6e2b348657c309dba2360629c20 (oxfmt-only). Job tier stamp at a063f54fcae5770cad0802fdda63643b68ed6e1b (110 s).
- [PR #92](https://github.com/iseoane/isSWF/pull/92) merged at head b4568b38da180193be87a719dd82339bbe06e0d6 on green CI (run 50677073580, ubuntu and windows); merge 9a64a5f302ed2c8c4d70618c91ed4d1fecdbce72. Close verification 90/90 passed at 9a64a5f3 (282 s), [close-verification.json](close-verification.json).
- merge risk: medium (V003)

### Acceptance

- Default off. Show switch state, expected local wake time and missing data explicitly. Use Claude's threshold and reset delay as the reference. Never infer authorization from a timer, memory or a plan. Do not schedule from unknown data or without eligible work.
- Exercise cancellation, session or project changes, stale data, duplicate notifications and one-shot behavior on Linux. Windows-specific checks belong to I0115. Verify no regression in Claude Code and document supported providers and limitations in both languages.

## Proposals

- 2026-12-20, operator report: review historical retrospective warnings in Claude Code and prevent the same backlog from filling Pi. The screenshot shows 16 consecutive closed-initiative warnings. Both use `tools/isswf-snapshot-core.mjs:484-511`; `tools/isswf-plan-core.mjs:228-242` treats an absent or malformed cutoff as applying to all initiatives. Check the adopting project's first applicable initiative and existing `<state>/retrospective.json` (`schemaVersion: 1`, numeric `from`) before considering any migration. Test both panels with many older closures, an actual missing decision after the cutoff, and explicit declines. Keep current omissions visible; do not infer historical refusals or edit other projects. Consider a collapsed summary for remaining warnings. Tracking only; no implementation or migration grant. Accepted 2026-12-20 by the operator; I0118 (new initiative, preparation only), operator answer "1".
