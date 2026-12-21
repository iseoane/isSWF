# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J006, r2
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J006. After checking the integrated I0120 panel in Pi, the operator wrote: "es mucho mas facil de leer el de claude.. ¿no podemos hacer algo para que el de pi se ve mas al estilo del de claude?", "y no puedo clicar ni moverme entre iniciativas/agentes/archivos en pi!", and asked for a wider panel.
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20 (I0120 creation and start), "haz el 120 y reprobamos todo cuando ya este todo hecho" and "ok" to the J006 proposal on 2026-12-21, recorded in the I0120 plan Decisions.
- Request mode: started; correction cycle 1 of 2. After checking the integrated panel in Pi on 2026-12-21, the operator accepted it except for the Agents tab: "en agentes algo de separacion [screenshot] po lo demas ok!".
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Correction A002: the coordinator fixes it inline as a trivial change (one blank line between Agents cards) on branch `i0120-j006-a002`, with no worker call.
  - Worker (A001): edits and commits on branch `i0120-j006-a001` in its worktree only. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` and of the installed `gentle-pi` package under `~/.pi/agent/npm/node_modules/gentle-pi/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J006-r2
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold the J001 to J005 changes; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: in Pi fullscreen at 140 columns or more, the side panel reads like the Claude Initiatives pane, is wider, and can be driven with the mouse as well as the keyboard.
- Why this work is needed (operator screenshots of 2026-12-21, Pi 1.10.0, panel at the initiative tip 6d01dc5b, terminal about 245 columns wide):
  - The panel is capped at 64 columns (`RAIL_SHARE` 0.3, `RAIL_MIN` 40, `RAIL_MAX` 64 in `tools/isswf-initiatives-pi-extension.mjs`, around lines 485-488).
  - The Initiatives tab prints every job of every initiative with its full objective over two or three lines, one line per attempt and review, and every inactive initiative with its jobs and blockers, so the active work is hard to find.
  - The Claude Initiatives pane (`hooks/register.tsx`) shows instead, for the same records:
    - a header line with the version, the project and AutoWakeUp;
    - the tab line;
    - a bordered card for each active initiative: `● I0120 · <title>`, then `jobs 4/5 ✓ · 1 <not closed>`, then `✓ 4 <completed>` folding the completed jobs, then the last completed jobs with `✓` and their objective on one line, then the current job as `▸ J005(M) (in-progress) <objective>…`, then one row per review round (`r2·R2`) with its attempts and reviews as boxed labels (`worker`, `reviewer`, `A003`);
    - one bordered card "No activas 3" (in English, "Not active") with one `○ <ID> · <title>` line per initiative.
  - The panel takes no mouse input. Pi 1.10.0's pi-tui exports `MouseRegion` and `ScrollView` (`node_modules/@earendil-works/pi-tui/dist/index.js`, lines 16-17) and enables terminal mouse tracking in fullscreen (`tui-alt-screen.js`, around line 16). The installed `gentle-pi` 2.7.0 sidebar uses them for clicks and the wheel (`lib/native-pointer-region.ts`, `lib/native-fullscreen-interaction.ts`, `lib/shell-sidebar-layout.ts`, `docs/gentle-shell.md`).
- Size: M, rendering and input of one panel, with tests.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Width: the side panel takes 35 % of the terminal columns, rounded, at least 40 and at most 90. It still shows only at 140 columns or more. The compact panel below the editor is unchanged.
  - Initiatives tab, with the Claude pane's structure and the data it already reads from the shared cores (the snapshot, status and review lineage the J003 tab uses; do not add a second reader):
    - A header line: `isSWF`, the project name and the AutoWakeUp state (the F8 line moves into it, keeping its text). Then the tab line, then the live subagents line as today.
    - A card with a border for each initiative the Claude pane treats as active: `● <ID> · <title>` in the accent color, the job count line, completed jobs folded into one `✓ N completed` line except the last two completed jobs, which show `✓ <job>(<size>) <objective>` on one line, then each job that is not completed as `▸ <job>(<size>) (<state>) <objective>`, cut to one line with `…`, followed by one line per review round with its records as bracketed labels, for example `r2·R2 [A003] [reviewer]`, colored by result.
    - Blockers and warnings keep their colors and stay visible.
    - One card with a border, `Not active N`, with one `○ <ID> · <title>` line per inactive initiative, cut to one line.
    - Borders use box-drawing characters (`╭─╮│╰─╯`) in the theme's border or dim color, and are drawn after wrapping, so the width count stays right.
    - English only, as today.
  - Agents and Files tabs: the same header and tab line; their content is unchanged except that it fits the new width.
  - Agents tab (r2): one blank line separates each role card (coordinator, each role, `resolving…`) from the next, so the groups read apart; no blank line after the last card. Test RED first in `tests/isswf-initiatives-pi.mjs` on `agentCards`.
  - Mouse, in fullscreen only, through the host pi-tui's public `MouseRegion` (and `ScrollView` if it fits) resolved from the same `hostKit()` module as the other components:
    - A left click on a tab name in the tab line switches to that tab.
    - A left click on a row selects it as the keyboard selection would: on the Files tab it opens or folds the folder, or shows or hides the file, as Enter does today; on the Initiatives tab it moves the browse position to that initiative or job.
    - The wheel scrolls the panel by lines, without moving the conversation.
    - A click does not take the editor's focus away for typing. Typing still goes to the editor.
    - If the host pi-tui has no `MouseRegion`, or the panel gets no mouse events, the panel works as today with the keyboard. Report which of these you could confirm from the Pi 1.10.0 source (how mouse events reach a component in the layout the panel mounts into, under both `dist/cli.js` and the managed `dist/bundle/cli.js`), and cite file and function in the attempt record.
  - Keyboard: F6, F7, Tab, the arrows, Enter and Esc keep their current behavior.
  - Gentle Shell: read in `gentle-pi` how its sidebar mounts. Report in the attempt record what happens when both extensions are loaded in fullscreen (which one shows, or whether they conflict), from the source. Document it in both languages. Do not change behavior for it unless the two panels would corrupt the layout; in that case stop and report.
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs`, next to the existing panel tests:
    - Width: 35 % at 200 and at 245 columns (70 and 86), the 40 minimum and the 90 maximum, and no side panel below 140 columns.
    - Initiatives tab layout: with fixture records like I0120 (four completed jobs, one in progress with two review rounds) and two inactive initiatives, the rendered lines contain the header, the bordered active card with `✓ 4 completed` folding all but the last two completed jobs, the `▸` job line and the round lines, and the `Not active 2` card; every line is at most the panel width in visible columns.
    - Mouse: with a stand-in `MouseRegion` and mouse events, a click on `Agents` switches the tab, a click on a Files folder row opens it, and a wheel event scrolls; with no `MouseRegion` in the kit, the panel still mounts and the keyboard tests still pass.
    - The existing panel, AutoWakeUp and compact widget tests still pass.
  - Docs, EN and ES, in "Initiatives in Pi": the width rule, the new layout in a few sentences, the mouse actions, and what happens with Gentle Shell loaded.
- Explicit exclusions:
  - No change to the Claude pane, the compact widget, AutoWakeUp, the snapshot or status cores' outputs, or the director.
  - No Engram or Codegraph status in the header: Pi exposes no state for them that the panel can read without starting a process.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .` passes. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. The width rule holds as stated.
  3. The Initiatives tab shows the header, the bordered active cards with folded completed jobs, the current jobs with their round lines, and the `Not active` card, within the panel width.
  4. In fullscreen, clicks on tabs and rows and the wheel work as stated, the keyboard behaves as before, and without mouse support the panel works as today.
  5. Docs in both languages match the behavior, including Gentle Shell.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  7. The operator checks the panel in Pi once J006 is integrated; the worker does not run Pi.
- Impact map: at base 6d01dc5b8fa1cb5d30d69e9953c8492f76b3afe2.
  - Consumers of the change: `mountPanel`, `railWidth`, the Initiatives tab card builder (around line 315) and the tab and Files key handling (around lines 660-695) in `tools/isswf-initiatives-pi-extension.mjs`, and the default export's panel mount (around line 1252).
  - Existing guards and checks: `tests/isswf-initiatives-pi.mjs`, `.factory/verification.json` check `isswf-initiatives-pi`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `hostKit`, the layout-node symbol check, `paint`, `truncateToWidth` and `wrapTextWithAnsi`; the shared cores the J003 and J004 tabs use (`tools/isswf-snapshot-core.mjs` and its callers); the Claude pane's card logic in `hooks/register.tsx` as the reference for what is active and what folds.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the current panel layout, tabs and keys are tested; the new layout and the mouse are not. This job adds them.
  - Build: none.
  - Dead code: Knip runs in CI. Export only what a test or another module imports. Remove rendering code the new layout replaces.
  - Duplicated logic: if the folding or active rule exists in `hooks/register.tsx` only, move it to a shared core used by both, rather than copy it.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - If a shared core changes: `node tests/initiative-snapshot.mjs .` and the Claude hook tests the job tier runs.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` and `.tsx` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion.
- Methodology considered:
  - isswf-writing: not selected: a few sentences per language in an existing section.
  - isswf-interview: not selected: the operator's screenshots and answers settle the scope.
  - researcher: not selected: the coordinator located the pi-tui mouse API and the Gentle Shell reference.
  - planner: not selected: one panel.
  - design principles: selected: one shared rule for what is active and what folds, in Claude and Pi.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: layout tests measure visible width; mouse tests use the host API's event shape.
  - isswf-debug: not selected: no defect to locate.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-e2e: not selected: the operator's final interactive check covers the live host (criterion 7).
  - isswf-security: not selected: display and local input only; no new file reads, process or network access.
  - isswf-performance: not selected: same data, same refresh.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → the shared active and fold rule; `.agents/roles/references/verification-principles.md` → the RED/GREEN pair, visible-width assertions and mouse event fixtures.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, design principles and verification principles.

## Independent review

- Required: yes. The panel takes over terminal input in fullscreen; a wrong mouse or key handler can steal input from Pi's editor.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 2; V001 (pass, candidate 264287204246c69bb1fd6cb57fc68ad5320276fb).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a3ac7ad77eaf77487ec1a5203b38f3a40d404ea9
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`, `hooks/register.tsx` (reference), `tools/isswf-snapshot-core.mjs`.
  - Docs: `docs/en/installation.md` and `docs/es/installation.md` ("Initiatives in Pi").
  - Read only: the installed Pi release under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/` and `~/.pi/agent/npm/node_modules/gentle-pi/` (MIT; use it as a reference for the pi-tui API, do not copy its code).
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence: J006 A001 integrated at the r2 base (A001 was built on 6d01dc5b8fa1cb5d30d69e9953c8492f76b3afe2); the I0120 plan Decisions of 2026-12-21 on J006; the operator's screenshots of the Pi panel and the Claude pane, described under Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows not observed (mouse and box-drawing characters on Windows terminals are covered by CI tests only, and natively in I0115). The live mouse path under the managed launcher is confirmed from source, not run.

## Dependencies and ownership

- Dependencies: J005, integrated into `initiative/I0120` at 6d01dc5b.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j006-a002` for A002 (A001 used `i0120-j006-a001`), created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owned `.factory/initiatives/I0120/jobs/J006/A001.md`; the coordinator owns `A002.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the dispatch default effort.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j006-a002`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call (used by A001) and this coordinator correction, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review, then the operator checks the panel before PR #95 merges. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
