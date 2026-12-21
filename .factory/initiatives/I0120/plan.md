# I0120: Pi side panel under the managed launcher, with parity with the Claude pane

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-20: Created and started at the operator's request. The operator reported that the Pi side panel did not show ("sigue sin salirme el panel en el sidebar"). Once it showed through the unbundled CLI, the operator said: "no hay colores, es demasiado estrecho y no tiene iniciaticas, Agentes y Archivos, como el de claude". Offered a job in I0115 or a new I0120, the operator answered "Ok y adelante con la 118 y 120". Every job runs in plan order through review and integration into `initiative/I0120`, then one pull request to `main`. Jobs start after I0118 J001 is integrated, one agent-heavy job at a time.
- 2026-12-20: Grounding.
  - The managed Pi 1.10.0 launcher `~/.pi/agent/bin/pi` runs `dist/bundle/cli.js`. That bundle embeds its own pi-tui in `dist/bundle/chunks/`.
  - `hostKit` in `tools/isswf-initiatives-pi-extension.mjs` (around 304-310) accepts only `dist/cli.js`. `mountPanel` checks `instanceof VStack`, which also fails against a different copy of the class. Under the managed launcher only the compact widget shows.
  - Both copies use the global `Symbol.for("@earendil-works/pi-tui/layout-node")`, so a structural check can work across them.
  - The release installs `@earendil-works/pi-tui` 1.10.0 beside `pi-coding-agent`.
  - The panel is `RAIL_WIDTH = 32` columns at 140 or more terminal columns. It renders plain text cards without theme colors.
  - The Claude pane (`hooks/register.tsx`) has Initiatives, Agents and Files tabs, described in `docs/en/installation.md` under "Initiatives pane".
- 2026-12-21: J001 confirmed by the operator's screenshot of the side panel under the managed launcher. Width rule for J002, proposed by the coordinator and approved by the operator ("ok a tu propuesta"): the side panel takes 30 % of the terminal columns, rounded, at least 40 and at most 64; it still shows only at 140 columns or more, and the compact panel below the editor stays as it is.
- 2026-12-21: AutoWakeUp stayed "unavailable" in the operator's Pi session after a DeepSeek turn on NaN failed with HTTP 402 and later turns ran on openai-codex. The coordinator read the cause in `autoWake`: a turn on a provider other than Anthropic or Codex, or a request that fails before its stream, marks the session ambiguous until the extension reloads. Asked "¿podemos incluir el que reconozca la cuota de NaN y OpenCode?", the coordinator proposed a job; the operator answered "1 ok, 2 sigue en unavailable, 3 olvidate de NaN": J005 in I0120, a quota that is not a 5-hour window stays "unavailable", and NaN is out of scope. OpenCode quota is recognized only from header names observed in a real OpenCode turn.
- 2026-12-21: A diagnostic Pi extension (not committed) logged one session: an `opencode` (Zen) turn answered HTTP 402 with no quota header, and an `openai-codex` gpt-6.2-sol turn streamed over WebSocket with no `after_provider_response` event at all; its quota arrived as a `codex.rate_limits` stream event, which `autoWake` does not read, so the request stays pending and the session turns ambiguous. The operator then said: "no tengo suscripcion de go, tengo codex que uso en Pi y opencode zen (gratuidoto) en opencode". OpenCode Zen has no 5-hour window, so under the earlier decision it stays "unavailable" and J005 reads no OpenCode quota. J005 instead reads the Codex quota from the `codex.rate_limits` stream event, with field names taken from a logged real event, and keeps the recovery after unreadable providers and failed requests.
- 2026-12-21: The operator answered "haz el 120 y reprobamos todo cuando ya este todo hecho": jobs J002-J005 integrate after a passing review without a per-job interactive check; the operator checks the whole panel in Pi once every job is integrated, before the pull request merges.
- 2026-12-21: J005 brief r2, a coordinator correction within the J005 objective: A001 drops the quota and the wake when a Codex turn hits the 5-hour limit (the turn ends with an `error` or `response.failed` event, which loses provenance). r2 keeps the `codex.rate_limits` sample of such a turn. Correction cycle 1 of 2, attempt A002 on the A001 branch.
- 2026-12-21: J005 integrated into `initiative/I0120` at 6d01dc5b and PR #95 opened. In the operator's Pi check the side panel showed the AutoWakeUp time after a Codex turn, and the operator asked for a wider panel, then: "es mucho mas facil de leer el de claude.. ¿no podemos hacer algo para que el de pi se ve mas al estilo del de claude?" and "y no puedo clicar ni moverme entre iniciativas/agentes/archivos en pi!", pointing to the Gentle Shell sidebar of the installed `gentle-pi` package, which uses pi-tui 1.10.0's public `MouseRegion` and `ScrollView`. The coordinator proposed J006 (Claude-pane structure, 35 % width up to 90 columns, mouse clicks and wheel) and the operator answered "ok". PR #95 waits for J006; the operator checks once at the end.
- 2026-12-21: J006 integrated at a3ac7ad7 (V001 pass, medium); the initiative tier passed at that tip in 296 s after a rerun (the first run failed only the `tests/isswf-review-prepare.mjs` time budget, 94 % of 60 s, at load average 6). Operator Pi check: "en agentes algo de separacion [screenshot] po lo demas ok!". The coordinator fixes the Agents spacing inline as correction A002 under brief r2, with a delta review.
- Operator 2026-12-21: retrospective accepted. Answer: "Ok y ok". Record `.factory/retrospectives/2026-12-21-i0120.md`, analyzed by an `isswf-researcher`.

## J001

- Status: completed
- Size: S, recognize the managed bundle launcher
- Objective: The Pi side panel mounts when Pi 1.10.0 runs through its managed launcher (`dist/bundle/cli.js`), as it does through `dist/cli.js`, and still falls back to the compact widget for any unrecognized layout
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Under the managed launcher's `dist/bundle/cli.js` the panel mounts at 140 or more columns, with F6 and F7 working. Under `dist/cli.js` nothing changes. An unrecognized CLI path or layout keeps the compact widget. Tests cover both CLI paths and a foreign layout. The compatibility paragraph in both languages names the managed launcher. A native interactive run through `~/.pi/agent/bin/pi` is recorded as evidence.

### Evidence

- V001 pass (medium) at candidate c1b3bc20; job tier passed in 126 s with stamp at c04b37af; handoff coverage ok; operator screenshot 2026-12-21 shows the side panel under the managed launcher (criterion 5)
- merge risk: medium (V001)

## J002

- Status: completed
- Size: S, theme colors and a wider panel
- Objective: The Pi side panel uses the active Pi theme's colors for states and warnings, as the Claude pane does, and is wide enough to read
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- States, blockers, warnings and running subagents use the theme's `success`, `warning`, `error`, `accent` and `dim` colors. The cut-to-width logic counts visible width, not escape codes. The panel width follows a rule the operator approved. Tests and docs in both languages.

### Evidence

- V001 pass (low) at candidate 72addf3d; job tier passed in 100 s with stamp at 9b752027; handoff coverage ok; operator check deferred to the end of I0120 (Decisions 2026-12-21)
- merge risk: low (V001)

## J003

- Status: completed
- Size: M, Initiatives and Agents tabs
- Objective: The Pi side panel has Initiatives and Agents tabs that show the same information as the Claude pane's tabs, from the same shared cores
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A key switches tabs in browsing mode. The Agents tab lists the coordinator and one row per delegated role with runs, skills and references, as `tools/isswf-run-usage-core.mjs` reports them. No logic is copied from `hooks/register.tsx` that a shared core can supply. Tests and docs in both languages.

### Evidence

- V001 pass (low) at da56840c, S1/S2 fixed by A002; V002 delta pass (low) at d404a0ed, S3/I1 not-material; job tier passed in 127 s with stamp at cc376465; handoff coverage ok; operator check deferred to the end of I0120 (Decisions 2026-12-21)
- merge risk: low (V002)

## J004

- Status: completed
- Size: M, Files tab
- Objective: The Pi side panel has a Files tab that browses an initiative's plan, briefs and records and shows a selected file, as the Claude pane does
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Only files inside the selected initiative's folder are listed and read. The selected file shows below the tree within the panel's width and height. File text is shown as data. Tests and docs in both languages.

### Evidence

- V001 pass (medium) at 46263070, S1/S2 not-material; job tier passed in 148 s with stamp at b2c346e2 (53 passed, claude-plugin-test included); handoff coverage ok; operator check deferred to the end of I0120 (Decisions 2026-12-21)
- merge risk: medium (V001)

## J005

- Status: completed
- Size: M, AutoWakeUp provenance and Codex WebSocket quota
- Objective: AutoWakeUp in Pi recovers after a turn on a provider it cannot read or a request that fails before its stream, and reads the Codex 5-hour quota that Codex WebSocket streams report in a `codex.rate_limits` event
- Depends on: J004
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A turn on an unrecognized provider, or a request that ends without a stream, no longer leaves AutoWakeUp unavailable for later Anthropic or Codex turns; overlapping or interrupted exchanges still refuse a sample. A Codex turn over WebSocket yields its 5-hour quota from the `codex.rate_limits` stream event, read only from field names observed in a real event. A quota that is not a 5-hour window, OpenCode Zen included, shows as unavailable. NaN is out of scope. Tests and docs in both languages.

### Evidence

- V001 fail at a35234a9 on a coordinator preparation error (S1 fixed by records-only A003; S2, S3 not-material); V002 pass (medium) at fb2e555b; job tier passed in 149 s with stamp at 01369946; handoff coverage ok; merged at 6d01dc5b; operator Pi check 2026-12-21 shows the AutoWakeUp time after a Codex turn
- merge risk: medium (V002)

## J006

- Status: completed
- Size: M, Claude-pane structure, width and mouse for the Pi side panel
- Objective: The Pi side panel reads like the Claude Initiatives pane (a compact header, a bordered card for the active initiative with completed jobs folded and the current job's attempts by round, and one bordered "Not active" card), is wider, and takes mouse clicks and the wheel
- Depends on: J005
- Brief: [brief-r2.md](jobs/J006/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The Initiatives tab follows the Claude pane's structure from the same shared cores. The panel takes 35 % of the columns, from 40 to 90, at 140 columns or more. In fullscreen a click on a tab switches to it, a click on a row selects it (and opens a folder or file on the Files tab), and the wheel scrolls; the keyboard keeps working as before. Behavior with Gentle Shell's sidebar loaded at the same time is checked and documented. Tests and docs in both languages.

### Evidence

- A001 RED 76193238, GREEN 73ff9c52, docs c2574462; V001 pass (medium) at 26428720 with S1 not-material and S2, S3 known-limit for the operator Pi check; job tier passed in 153 s with stamp at 5bbb8334; handoff coverage ok
- A002 (coordinator, Agents spacing after the operator check) RED 85e9608b, GREEN ec5de706; V002 delta pass (medium) at 9ce0f77a with no findings; job tier passed in 173 s with stamp at 169888e3; handoff coverage ok
- merge risk: medium (V002)
- Operator recheck in Pi accepted on 2026-12-21 ("120 probado y ok!"). Initiative tier at feed432f passed (90 checks, 308 s); PR #95 merged at 58191e8f on green CI (Linux and Windows); close verification at 58191e8f passed (90 checks, 288 s).
