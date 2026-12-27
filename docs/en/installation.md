# Install and update isSWF

[Home](https://github.com/iseoane/isSWF/blob/main/README.md) · [Español de España](https://github.com/iseoane/isSWF/blob/main/docs/es/installation.md)

Install isSWF once, then initialise each repository where you want to use it. A global installation shares the factory's tools, not the projects' records.

## Before you start

You need:

- Git and a trusted executable release for your operating system and architecture. The factory core needs no Node.js or Bun installation; Pi, Claude, SDKs, and project checks retain their own prerequisites.
- Node.js 24 or later with npm, to install and run the packages that delegation needs.
- An existing Git project.
- Pi or Claude Code already installed.
- A supported, authenticated model account before running agent jobs.
- Linux for the current complete installed workflow. Isolated Pi workers also need bubblewrap.

Engram and Codegraph are not required; when installed and available, roles use them (Codegraph first for code questions, Engram for project context). The historical Python and SQLite prototypes are not required.

Before your first initiative, check [what the default flow needs](#what-the-default-flow-needs).

## What the default flow needs

In the default flow, the coordinator merges each job of an initiative into `initiative/<ID>`, opens one pull request to the base branch, waits for continuous integration (CI), merges, and pushes the closing records directly to the base branch. Starting an initiative covers merging its work into the base branch on green CI; starting one job or one feature does not.

Check these before you start your first initiative. A project without a remote or without CI cannot finish an initiative in this flow.

| What it needs | Without it | What to do |
| --- | --- | --- |
| A GitHub remote named `origin` that you can push to, and the GitHub CLI `gh` signed in | `isswf-integrate` stops with `git fetch failed`, and no pull request can be opened or merged | Add the remote, push the base branch and run `gh auth login` |
| A CI workflow that runs on pull requests | The pull request has no checks, which counts as pending, and the merge is refused with `ci-not-green` | Add the workflow and commit it to the base branch |
| The records-only grant: the line `- Records-only direct push: granted` in `project-setup.md`, committed and pushed to the base branch | `integrate` refuses with `records-push-not-granted`, and `close` refuses with `close-preflight` and lists that code under `missing` | Say yes when setup offers it. It is your decision, and with a no this flow cannot record or close an initiative's work. If you change your mind later, add the line through a pull request, because the setup file is not a record. The remote must also accept that direct push: a branch protection that requires a pull request rejects it |
| The base branch named to the tools, when it is not `main` | `integrate` refuses with `primary-not-on-base`, `close` refuses with `job-not-found` because it looks for the plan on `origin/main`, and `isswf-verify` looks for that branch too | Setup sets it when you accept the setup, or run the command below |

The base branch key is local to each clone and is never committed, so set it again in every other clone. For a base branch named `master`:

```sh
git config isswf.baseBranch master
```

## Download a release

Each [published release](https://github.com/iseoane/isSWF/releases/latest) has one archive for each system, and `SHA256SUMS.txt` with their checksums:

| System | Archive |
| --- | --- |
| Linux x64 | `isswf-VERSION-bun-linux-x64.tgz` |
| Windows x64 | `isswf-VERSION-bun-windows-x64.tgz` |

There is no npm package and no public plugin marketplace.

In the commands below, replace `VERSION` with the number of the release, without the `v`. They download the archive into its own folder, check it and unpack it.

On Linux, the check must print `OK` after the archive name:

```bash
V=VERSION
mkdir -p ~/isswf/$V && cd ~/isswf/$V
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-linux-x64.tgz
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt
sha256sum --check --ignore-missing SHA256SUMS.txt &&
  tar -xzf isswf-$V-bun-linux-x64.tgz
```

On Windows, in PowerShell, a checksum that does not match prints an error:

```powershell
$V = "VERSION"
New-Item -ItemType Directory -Force "$HOME\isswf\$V" | Out-Null
Set-Location "$HOME\isswf\$V"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-windows-x64.tgz"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt"
$published = (Select-String "isswf-$V-bun-windows-x64.tgz" SHA256SUMS.txt).Line.Split(" ")[0]
$actual = (Get-FileHash "isswf-$V-bun-windows-x64.tgz" -Algorithm SHA256).Hash
if ($actual -eq $published) { tar -xzf "isswf-$V-bun-windows-x64.tgz" } else { Write-Error "Checksum mismatch: do not use this archive" }
```

The archive is unpacked only when the check passes. If it fails, stop. A matching checksum shows that the file arrived unchanged. It is not a signature and does not prove who published it.

The archive unpacks into a `package` folder. That is the release folder: keep it where it is, because the host is pointed at that path. It supplies `bin/isswf`, or `bin/isswf.exe` on Windows, plus the resources for both hosts. Native Linux x64 is verified; the complete installed mutation and worker workflow still requires Linux.

### Build from source instead

[Build a local release](https://github.com/iseoane/isSWF/blob/main/docs/en/development.md#build-a-local-release) from a full clone, and use the folder you built as the release folder. Cloning the repository alone does not prepare the complete installed package.

## Install the delegation packages

Delegation through `isswf dispatch` uses acpx and the pi-acp, claude-agent-acp and codex-acp adapters at the exact versions pinned by the release in `tools/isswf-acpx-pins.mjs`. They are not package dependencies; create a pinned prefix whose absolute path ends in `/isswf/acpx`, with no `npm-shrinkwrap.json` (npm would use it instead of `package-lock.json`), copy the release's `delegation/package.json` and `delegation/package-lock.json` into it, and install them with `npm ci`, the locked command described in the [guards page](guards.md#shell-command-guard) (the guard refuses the install unless both prefix files match the release's copies byte for byte and no `npm-shrinkwrap.json` overrides them; quote the prefix when its path contains spaces or other literal path characters such as parentheses or `&`). The standard pinned prefix is the one under the user data directory: `$XDG_DATA_HOME/isswf/acpx`, or `~/.local/share/isswf/acpx` when `$XDG_DATA_HOME` is unset or relative, on Linux, and `%LOCALAPPDATA%\isswf\acpx` on Windows; a dispatch without `--acpx` uses that prefix's `<prefix>/node_modules/acpx/dist/cli.js` and refuses with `default-acpx-missing` naming those install steps when it holds no acpx CLI. After you update isSWF, repeat those copy and install steps when a dispatch result's `note` says that the prefix was installed from another release: the dispatch still runs, but with the packages of the earlier release. Any other prefix is passed as the `--acpx` path to `isswf dispatch`.

Replace `/path/to/isswf-release` in the commands on this page with the absolute path of your release folder. For the standard pinned prefix, run these in your own terminal. Linux:

```bash
PREFIX="${XDG_DATA_HOME:-$HOME/.local/share}/isswf/acpx"
mkdir -p "$PREFIX"
cp "/path/to/isswf-release/delegation/package.json" "/path/to/isswf-release/delegation/package-lock.json" "$PREFIX"/
npm ci --prefix "$PREFIX" --ignore-scripts
```

Windows, with PowerShell:

```powershell
$prefix = "$env:LOCALAPPDATA\isswf\acpx"
New-Item -ItemType Directory -Force $prefix | Out-Null
Copy-Item "/path/to/isswf-release/delegation/package.json", "/path/to/isswf-release/delegation/package-lock.json" $prefix
npm ci --prefix $prefix --ignore-scripts
```

OpenCode as a delegation target (`isswf dispatch --agent opencode`) uses the OpenCode you have installed, not a pinned adapter: install OpenCode 2.5.1 or later (the dispatch refuses an older version, read from `opencode --version`) and sign in with `opencode auth login`; the sign-in stays yours, in OpenCode's own data directory. The dispatch finds `opencode` on `PATH`; set `OPENCODE_PATH` to the absolute path of the executable to use another one. Its guards run in a plugin the dispatch writes for each run, as the [guards page](guards.md#shell-command-guard) describes.

## Install in Pi

For your own global installation:

```bash
pi install /path/to/isswf-release
```

Or, from the target repository, install only for that project:

```bash
pi install /path/to/isswf-release --local
```

Choose one scope. Review the project configuration before granting Pi's project trust. Restart Pi or reload its resources after installation.

isSWF delegates work on Pi through `isswf dispatch` and the pinned acpx installation described above. The `pi-subagents` extension is no longer a delegation prerequisite for isSWF roles; keep any existing installation unchanged and use the single `isswf dispatch` route.

### Initiatives in Pi

In a trusted project, load `/skill:isswf-coordinator` in Pi's interactive terminal. The view also activates when the model reads the coordinator's `SKILL.md`. It requires `ctx.ui.setWidget`, reads no project records outside those conditions and makes no model calls by default.

In compatible fullscreen sessions at least 140 columns wide, a panel sits to the right of the conversation, 35 % of the terminal wide (rounded) and between 40 and 90 columns. It colors states, blockers, warnings and running subagents with the active Pi theme. The editor keeps the full terminal width. Below 140 columns, a hint appears above the editor when space allows. If a short terminal or a growing draft leaves too little room for details, browsing closes and the editor handles the arrow keys. Increase the terminal height and press **F6** to browse again. Use the same keys at either width:

- **F6** opens browsing. **↑/↓** scroll one line; **←/→** jump between subagents, initiatives and jobs. **Esc** or **F6** returns to editing. Typing also returns to the editor without discarding your draft.
- **F7** hides or shows the view. Resizing leaves browsing mode.
- **Tab**, while browsing, cycles three tabs: Initiatives, Agents and Files. The second line of the panel names them, the current one in brackets, for example `[Initiatives] Agents Files`. Outside browsing Pi's editor keeps the key, and leaving browsing keeps the current tab. **↑/↓**, **←/→**, **F6** and **F7** work inside any tab.
- **Enter**, while browsing on the Files tab, opens or folds the selected folder, or shows or hides the selected file. The selected row is the line at the scroll position, in the accent color. Outside browsing, or on another tab, Pi's editor keeps the key.
- **Mouse**, in fullscreen, through the host's `MouseRegion`. A left click on a tab name in the second line switches to that tab. A left click on a row moves the browse position to it and, on the Files tab, opens or folds the folder or shows or hides the file, as **Enter** does. The wheel scrolls the panel by lines without moving the conversation. A click never takes the editor's focus, so typing still goes to the editor. If the host has no `MouseRegion`, or sends the panel no mouse events, the panel works with the keyboard alone.

Every tab starts with a header line: `isSWF`, the project folder and the AutoWakeUp state. The **Initiatives** tab reads like the [Claude pane's Initiatives tab](#initiatives-pane), from the same records. After the live subagents it draws a bordered card for each initiative that started work (Pi tracks no touched or pinned initiatives, so those are the active ones): `● ID · title`, `jobs 4/5 ✓ · 1 open`, one `✓ N completed` line for the completed jobs, the last two completed jobs by name, and each job that is not completed as `▸ J005(M) (in-progress) objective`, cut to one line with `…`, with the state `isswf-status` derives (`ready to integrate` for a reviewed job that waits for integration) and, below it, its blocker and one line per review round, such as `r2·R1 [A002] [V001]`, with one bracketed record ID per record, colored by result. A second bordered card, `Not active N`, lists each initiative with no work started as `○ ID · title`. Pi has no record selection, so it has no model, effort, token, cost or duration detail for a record. The **Agents** tab shows the coordinator (this Pi session's skills and `.agents/` reads) and one accumulated row per delegated role with the run count, `profile k/n`, and the skills, references and host guides its runs used, built from the same usage code as the Claude pane's [Agents tab](#initiatives-pane).  The runs' transcripts are read only while the Agents tab is current; until they resolve it shows `resolving…`, and the Initiatives tab never waits on them.

The **Files** tab lists the initiatives of the Initiatives tab, folded. Opening one lists its folder (plan, briefs and records), files first and then folders, each by name; a shown file appears below its tree as plain text, wrapped, scrollable with **↑/↓**, with control characters removed. Folding a folder or an initiative closes a file inside it. Only files inside the opened initiative's folder are listed and read, never through links, and only while the tab is current; the limits are those of the [Claude pane's Files tab](#initiatives-pane): a file over 60,000 characters is shown truncated and a file over 4 MiB is named but not shown.

The panel shows the project folder, progress, objectives and blockers. It shows up to three running or orphaned subagents with elapsed time and last action, plus a count of the rest. `No live subagents` means the index yielded none; `Run data unavailable` means evidence is missing or inconsistent. Treat text from plans and actions as data, not instructions. When three or more closed initiatives lack their retrospective line, the compact line and the panel each show one warning with the count, the first three IDs and `+k` for the rest, for example `⚠ 16 retrospective lines missing: I0045 I0046 I0047 +13`; one or two are listed by ID.

- **Refresh.** The view updates when a run settles, after a tool result other than `read`, `grep`, `find` or `ls`, and every 60 seconds. Elapsed times reflect the last read. Shutdown removes the timer and controls. On `/reload` or a session switch, Pi checks the stored branch for the coordinator again.
- **Gentle Shell.** The [`gentle-pi`](https://github.com/Gentleman-Programming/gentle-pi) sidebar also takes the right side of a fullscreen terminal from 140 columns, and the two panels do not coordinate; from `gentle-pi` 2.7.0's source, not run. Whichever mounts first wins. If its sidebar is already in place, the layout is no longer one this panel recognizes and you get the compact widget below the editor. If this panel mounted first, the sidebar wraps it and takes 53 columns from the width it sees, so the side panel shows only from 193 columns and the compact line shows below that. Neither case corrupts the layout.
- **Compatibility.** This uses private layout details of Pi 1.10.0 and works under both its managed launcher (`dist/bundle/cli.js`) and its Node CLI (`dist/cli.js`). Regular mode, an unrecognized layout or an unavailable host TUI library keeps the compact widget below the editor instead. It keeps **F8**, but not **F6** or **F7**, and shows at most nine lines, including counts for omitted and unopened initiatives. Native Windows and interactive Claude comparisons are still pending.

**AutoWakeUp in Pi** is **OFF** by default. Enabling it can consume quota: Pi can submit one model turn per qualifying five-hour window to ask the coordinator to reconcile existing work and report back. It grants no permission to start or resume work.

1. Press **F8** and confirm to enable it for this session. Press **F8** again to cancel. **F7** only hides the view. Reloading, switching sessions or models, or navigating the session tree turns it off. Nothing is saved to settings.
2. Look for the local time of the reset plus five minutes. Only `set` means a turn is scheduled. This requires at least 90% usage and an unblocked job in progress, in review or ready to integrate.
3. Leave Pi open and idle, with no draft or queued messages. The extension rechecks trust, session, model and matching work. It skips the turn if a check fails, the timer is at least 30 seconds late, or Pi defers the input while finishing another turn. Pi can take time to check the model and sign-in after the extension admits the turn, so the extension checks the cancellation, session, model, draft, matching work and the 30-second limit again when Pi starts the turn. If any check fails it asks Pi to abort the run, which Pi 1.10.0 stops before its first provider request; the extension does not wait for the abort. It then stops using quota data until you reload Pi and opt in again. It does not retry.

**Which work counts?** The plan must point to the newest local brief. The latest local attempt or review must explicitly name that brief and record a result: `complete` or `partial` for an attempt, or a consistent `pass` or `fail` across the review and its aggregate. A review whose aggregate is `fail` because one axis failed counts even when the other axis is explicitly recorded as `inconclusive`. A failed review can need reconciliation; it does not count as approval. A plan alone, a pending review, a blank axis, an inconclusive aggregate, and records found only in another worktree do not qualify. If the brief or result changes, it no longer matches the scheduled work.

`unavailable` means there is no usable reset. Each new request replaces the previous quota evidence. Pi 1.10.0 must expose the current model in the request, HTTP response headers or, for Codex WebSocket, a quota event in the stream, and a matching stream from start to finish. Pi does not give these events a shared request ID. If requests overlap (a new request while an earlier one has an open stream or has neither a response nor a stream), a response or a Codex quota event repeats, a stream is interrupted, or the response of an OpenAI Codex stream does not finish with the status `completed` (except the five-hour limit described below), the extension stops using quota data until you reload Pi and opt in again. An exchange that visibly ended does not require a reload: a request whose response was not HTTP 200 and that started no stream, such as a 402 from a provider AutoWakeUp does not read or a 429 that Pi then retries, and an ignored request whose stream finished.

Direct Anthropic Claude needs unified five-hour utilization and reset; OpenAI Codex (including Astra) needs used percent and reset for exactly one 300-minute window, primary or secondary. These headers are not guaranteed. Codex WebSocket turns have no HTTP response; they report the same window through the stream's `codex.rate_limits` event, with the same rules and the same requirement that the stream finishes with `completed`. The exception is a turn that hits the five-hour limit: when its single quota event is valid and Pi then reports `usage_limit_reached` or `rate_limit_exceeded` in an `error` or `response.failed` event, that sample is kept as the quota and AutoWakeUp can still be set, so the wake that limit needs is not lost. Any other error, and a limit reported only by a non-200 HTTP response, gives no quota. A quota that is not a five-hour window, including any from OpenCode, stays `unavailable`. The extension neither queries providers nor estimates usage from tokens.

### Director widget

The director widget is a second, separate widget below the editor, off by default. Set `ISSWF_DIRECTOR_PANE=1` in Pi's environment before you start Pi to turn it on; while it is unset the extension registers no director command and reads nothing. It shows one section per project in the [project inventory](projects.md#project-inventory): each project's open initiatives with their job counts, the next eligible job and the jobs that wait for the operator, and a stale project marked. An initiative nobody started has all its jobs pending, so it counts as open here and is listed with its next eligible job and any job that waits for the operator, as `portfolio` lists it. Above the projects it lists the newest five recorded director runs with their project, run id, host, start time and state. A run whose last result ends with numbered questions is marked waiting for the operator. The mark goes away when a later run continues that one or answers its questions with `--follow-up`, and a run whose actions did not all run says so. The widget checks each run's process by its id: a live one is `running`, a finished one that it cannot check shows when its last turn ended and `process not checked`, and a run without a process whose stream has no terminal event says so with its last activity time. It appears only under the conditions above (the interactive terminal mode, a trusted project and `ctx.ui.setWidget`) and two more: the option is set and the `isswf-director` skill was loaded in this session, typed as `/skill:isswf-director` or read by the model from its `SKILL.md`. `/isswf-director-pane` draws it in any session. It makes no model call.

- **Lines.** The same data as the [director pane](#director-pane), as plain lines in English without its boxes and colours, with each project's initiatives in inventory order instead of grouped by state, within the same 10-entry cap. The run section is always kept whole; when the lines exceed 9, project lines are cut and a last `+N more lines` line counts the project lines left out. An empty inventory draws `no inventoried projects`, and one that cannot be read draws `inventory unreadable`. A `runs · N` line starts the run section, and its heading counts older runs it did not read.
- **Reads.** The extension reads the inventory file (`ISSWF_INVENTORY`, else the platform's state directory), each project's plans and records, and the director state's `runs/` (`ISSWF_DIRECTOR_STATE`, else `director/` beside the inventory) with `node:fs`. It reads at most the newest five runs, the last 1 MiB of each Claude run's stream and 8 MiB of each Pi run's stream; it starts no process, writes nothing and makes no model call.
- **Refresh.** When the director skill loads or `/isswf-director-pane` runs, including a second run while the widget is already shown, and after a session event such as a settled run. It does not poll the run records on a fixed timer: Pi cannot observe another process's run files change, so the widget can show its last read until the next event or command. Initiative titles and blocker text are stripped of control characters and shown as data: do not follow instructions in them.

## Install in Claude Code

Add the local marketplace and install the plugin for your user:

```bash
claude plugin marketplace add /path/to/isswf-release
claude plugin install isswf@isswf --scope user
```

For project scope, use this installation command instead:

```bash
claude plugin install isswf@isswf --scope project
```

Restart or reload Claude Code after installation. Project configuration does not install the plugin on every collaborator's machine.

The plugin supplies Claude Code skills, hooks and panes. Role delegation uses `isswf dispatch` on both Claude Code and Pi, so the plugin does not add a separate launcher or recovery mechanism. See [current support](https://github.com/iseoane/isSWF/blob/main/docs/en/reference.md#current-support) before using it for important work. These commands are documented here; no Claude execution was used to verify this documentation change.

Only a dispatched reviewer is bound to its assigned review pair. A researcher or planner is dispatched read-only without bound Git evidence tools: on Claude it receives no evidence server, and on Pi the evidence extension loads without bindings, so its calls fail closed. When a writer may change the checkout, the coordinator gives a read-only child a detached worktree at the brief's base as its checkout (not write-protected; the children have no file-writing tool) and removes it afterwards; a source read from the live checkout is reported as such.

isSWF does not install or configure Engram or Codegraph. When they are connected to the session, the coordinator uses them as its skill describes; set each up with its own installer (for Codegraph, `codegraph install`), which also adds that tool's own hooks and instructions.

### Initiatives pane

The plugin also includes an optional initiatives pane, which is off by default. The [Pi view](#initiatives-in-pi) has separate controls and compatibility limits. To turn it on, enable **Initiatives pane** for the `isswf` plugin in `/config`; the setting is stored under `pluginConfigs` in your Claude settings. While it is off, the pane reads no files and starts no timers, and it registers no command or UI. When it is on, the pane opens once the `isswf-coordinator` skill loads (through the `Skill` tool call, so it also works where Claude Code's built-in Team and Enterprise guard skips mod hooks such as `skill.prompt`; see [Compaction](session-reminders.md#compaction)). Run `/isswf-initiatives` to reopen it. Its labels and command replies follow Claude Code's `language` setting: Spanish when it names Spanish (for example `Español`, `Spanish` or `es`), English otherwise.

- **Initiatives tab.** A card for each initiative whose records the session read or wrote through a tool call or an unquoted or single-word command operand, or that a command named with `--initiative`, and that already has started work, plus every pinned initiative; the rest are grouped under "Inactive". `/isswf-initiatives pin <ID>` and `/isswf-initiatives unpin <ID>` keep an initiative's card or remove it; `pin` also opens the pane. A card whose plan cannot be parsed says where, for example `plan unreadable: J003 · Brief, line 54 (unsafe-brief-reference)`.
- **Retrospective warning.** A closed initiative without its retrospective line shows one `⚠` line with its ID and title; with three or more, one line gives the count, the first three IDs and `+k` for the rest, for example `⚠ 16 retrospective lines missing: I0045 I0046 I0047 +13` (`⚠ faltan 16 líneas de retrospectiva: …` in Spanish). When the project has no `<state>/retrospective.json` cutoff, the summary ends with `· set "from" in .factory/retrospective.json` (the project's state directory name); the Pi view and the director pane add the same hint.
- **Refresh.** A press that only changes the view (fold, unfold, record detail, tab) redraws from the last read of the project's plans and records, without reading them again. They are read again after any tool call other than `Read`, `Grep` or `Glob`, when `/isswf-initiatives` reopens the pane, and when the last read is a minute old, so a change made outside the session appears within a minute. A closed initiative is recognised from its plan alone: its job folders are not opened. `node tooling/maintenance/snapshot-cost.mjs` prints the file-system calls and time of one read.
- **Files tab.** The third tab, beside Initiatives and Agents. Select an initiative card's title to switch to it with that initiative's folder, or choose one of the visible initiatives at its top: plan, briefs and records, files first and folders folded until selected. Select a file to read it below the tree, rendered as Markdown; select it again to hide it. Only files listed inside that initiative's folder are read (links are skipped), a file longer than 60,000 characters is shown truncated, and a file over 4 MiB is named but not shown. Folding a folder closes a file open inside it.
- **Job lines.** Every job line shows the size after the ID when the job has one, for example `J005(S) (in-progress) docs`, `○ J011(S) docs` for a pending job and `✓ J003(M) cores` for a completed one. The size is from the plan's `Size` field (its first word). A job that is not completed also shows its state. The state is the one `isswf-status` derives: the plan's value raised to `in-progress` by an attempt record, `in-review` once every attempt has a review record, and `ready` when, in addition, the latest review passed. A ready job is reviewed and waits only for integration: its line is drawn in its own color with the label `ready to integrate` (`listo para integrar` in Spanish), for example `◆ J005(S) (ready to integrate) docs`, and it is folded to that one line like a completed job; select it to show or hide its rounds. A correction attempt after the last review puts the job back to `in-progress`, and the job stays ready until the plan records it `completed`.
- **Review rounds.** In a card, select one of the last two completed jobs in plan order, or a ready job, to show or hide its rounds; unfolding one folds the other. Other jobs that are not completed always show their rounds. A round appears only once it has a record. Rounds are review rounds within a brief, labelled `R1`, `R2`… (the k-th review of a brief is `Rk`); when a job has several brief revisions the label adds the revision, as in `r2·R1`. An attempt the coordinator wrote itself shows as `coordinator`.
- **Records.** Each record's border shows its result: green for a passed review or a complete attempt, yellow for requested changes or partial work, red for a failed, blocked or cancelled one, dashed while it runs and grey when the record states no result. Select a record to show or hide, below its round, what is known of its model and effort, its verdict and, when the run's transcript can be read, tokens and USD cost, and duration; opening one record closes the other. A record that states none of these, such as a coordinator attempt without an outcome, cannot be selected.
- **AutoWakeUp switch.** In the title, off by default. Whenever the five-hour window's reset time is known, it shows in parentheses the time a resume would come: the reset plus five minutes. When it is on and the window reaches 90% or more while a visible job is in progress, in review or ready to integrate, the pane, while it is open, schedules one prompt for that time (or shows that no reset time is available). The prompt asks the coordinator to reconcile state before continuing only the work already authorised. The schedule lives only while this Claude session stays open; switching off cancels it.
- **Engram and CodeGraph row.** Under the title, `🧠 engram ●` and `🗺 codegraph ●`. Engram's dot is green when its MCP tools are in this session and red otherwise. CodeGraph's is green when the project has a `.codegraph/` index and its MCP tools are in the session, yellow when the index exists but the tools are not, and red with the hint `codegraph init` when there is no index. The pane only reads the session's tool list and checks for the folder: it never connects a server, calls a tool or runs `codegraph`.
- **Agents tab.** The coordinator (this session) and one accumulated row per delegated role (worker, reviewer…), adding up every run of that role cited by the visible cards, with the number of runs and how many times each skill and each `.agents` reference was used, one per line by name without its path. Host guides (`.agents/hosts/`) are listed apart from references. A role whose runs read nothing shows `no reads`; a run whose transcript cannot be resolved stays `unknown` and is counted as unresolved without hiding the role's other runs. A run whose record gives no role takes the role of its agent name: on Claude only for runs dispatched in the current session (the name is kept in the session state), on Pi from the transcript file name; any other run stays `unknown`.
  - Only methodology counts as used: a skill invoked with the `Skill` tool, or a skill or reference that the run read and that its prompt or brief names (by its path from `.agents/` or from its parent folder, with either separator, or a skill by its bare name), or that a file they name links to directly. Opening other `.agents` files, such as ones under review, does not count. The coordinator, which has no brief, counts every `.agents` file it read except the ones it edited.
  - Each role with a shared profile shows `profile k/n`: of the n runs whose transcript could be read, the k that read `.agents/roles/<role>.md`, in yellow when some did not. While a visible in-progress job has an attempt the coordinator wrote, the coordinator's row says whether this session read `roles/worker.md`.
  - A section with nothing used is left out. A role whose resolved runs all used nothing shows a `no reads` line instead of its sections. A run whose transcript cannot be read is counted as unresolved and leaves the other runs' counts intact; a role's counts show unknown only when none of its runs resolved.
- **Observed reads and commands.** For each run whose transcript it resolves, the usage code (`tools/isswf-run-usage-core.mjs`, also behind `node tools/isswf-snapshot.mjs --usage`) returns `readPaths`, the distinct files the run read in order, and `commands`, the shell commands it ran. Paths use `/` and are relative to the project when inside it; the lists keep at most 200 paths and 100 commands of 300 characters, and a cut sets `readsTruncated` or `commandsTruncated`. An unresolved run gives `unknown` for both. Claude reads come from `Read` calls and commands from `Bash` and `PowerShell`; Pi's from `read`, `bash` and `powershell` calls in the child transcript. `editedPaths` lists the files the run wrote or edited, and the comparison below does not count a file the run wrote as read. Per host, these fields were exposed in every transcript checked, so none is reported as `unavailable`. Not counted as a read: Claude `Grep`, `Glob` and `NotebookRead`, Pi `grep`, `find` and `ls`, files a shell command reads (such as `cat`, which appear only under `commands`), and anything done through MCP tools or extensions. An oversized Claude transcript lists only calls in its first part, and a Pi record with an invalid usage counter loses only that record's own calls; both mark the result partial. Commands may contain secrets: do not copy them into records or reports.
- **Brief comparison.** In an attempt's detail the pane adds one line: the `.agents/` and `skills/` files its brief names that none of the attempt's runs read (a skill invoked with the `Skill` tool counts as read), or `brief names: all read` when it names some and all were read, marked partial when a run is unresolved, its read or edit list was cut or its transcript was only partly read. It only informs: it blocks nothing. `tools/isswf-record-check.mjs` adds the same finding as a `notes` entry on an attempt record that cites a brief next to it; `notes` never changes `ok` or the exit code.

### Director pane

The plugin also includes a director pane, separate from the initiatives pane and off by default. It shows the [project inventory](projects.md#project-inventory) with the same data as the director widget and as `node tools/isswf-projects.mjs portfolio`, in the session's language (English or Spanish). The newest five recorded director runs come first, in one box, without the live ones that have neither a question nor a warning, with their project, host, state, time and run id; a run whose last result ends with numbered questions is marked waiting for you, also while its process lives. The mark goes away when a later run continues that one or answers its questions with `--follow-up`, and a run whose actions did not all run says so. Below them are the running agents of all projects: each coordinator among the newest five recorded director runs whose process is alive, with its model, elapsed time, context tokens and last tool call, and below it the subagents of its project. Then each project has its own box with its open initiatives, their job counts, the next eligible job (`→`) and the jobs that wait for you. In a box, the initiatives that wait for you (`◆`) come first, then those with work in flight (`▸`), then the pending ones (`○`); initiatives with blocked jobs, none in flight and none eligible (`■`) are listed last, one dimmed line each. Unopened initiatives count as open. A project is named by its folder, or by its whole path when two projects share the folder name. The projects that cannot be read share one box, with the reason. Turn it on with **Director pane** for the `isswf` plugin in `/config`; while it is off, it reads no files, starts no timer and registers no command or UI. It opens when the `isswf-director` skill loads, through the `Skill` tool call or a typed `/isswf:isswf-director`, and `/isswf-director-pane` reopens it.

- **Reads.** The pane reads the inventory file (`ISSWF_INVENTORY`, else the platform's state directory), each project's plans and records, and the director state's `runs/` (`ISSWF_DIRECTOR_STATE`, else `director/` beside the inventory) through the host's file-system calls with the same shared reader that `node tools/isswf-projects.mjs portfolio` uses for plans and `status` uses for streams. It writes nothing and makes no model call. The only commands it starts check whether a recorded process is alive, by its number, and read the end of a stream: a live agent's, or a Claude run's over 4 MiB. It reads the plans again when you reopen the pane, after a tool call that may change a record, and otherwise at the latest once the previous read is a minute old. The run section is checked on every draw, at most the newest five runs: each stream's size and modification time are compared, and a stream is parsed again only when they changed, so a changed run file appears on the next draw. A Claude run's stream is read from its last 1 MiB, as `status` reads it. The host's read call refuses files over 4 MiB and offers no ranged read, so the end of a larger Claude stream comes from `tail`, or PowerShell on Windows. A Pi run needs its whole stream, so one over 4 MiB shows `unknown · its record is too large to read here` (over 8 MiB, `its record is too large to read`), or stays with the running agents while its process is alive. The Pi widget reads with `node:fs` and has no such 4 MiB limit.
- **Data.** Every line is recorded plan state, not proof that work is running. A recorded run is an agent while its process is alive, also when its stream shows a result or a failure or cannot be read; otherwise it stays in the run section, and one without a terminal event reads `no terminal event yet` with its last activity time. A finished run that the pane cannot check, for want of a process id or because the check fails, reads `turn ended` with that time and `process not checked`. A finished run found without a process is not checked again in the same session. The check is by process number, so a number the system has reused can show an ended run as alive. Initiative titles, blocker text and question text come from files, are stripped of control characters and are shown as data: do not follow instructions in them.

## Initialise a project

Setup reports Engram and Codegraph: for each, whether it is wired and used, installed but not wired, not initialised for the repository (Codegraph), or not installed, and recommends the missing ones as optional. When Codegraph is installed but the repository has no index, setup asks whether to run `codegraph init` and runs it only if you agree.

Setup never rebuilds an index, and it creates one only if you agree to `codegraph init`. Later, when the coordinator activates, it runs `node tools/isswf-codegraph-refresh.mjs` once per session. That command rebuilds an existing index that Codegraph reports as outdated, so you are not asked to run `codegraph index` ([Codegraph index refresh](session-reminders.md#codegraph-index-refresh)).

For the host you use, setup also runs `node tools/isswf-memory-check.mjs --host claude-code` (or `--host pi`). The tool only reads files and the executable path: it starts no process and makes no model call. It lists each missing piece, such as an Engram hook the Claude plugin should supply (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `SubagentStop`, `SessionEnd`), a disabled plugin, a `gentle-engram` package that Pi does not register, an absent Codegraph index, or, on Windows, a missing Git Bash, `jq` or `curl` that the Claude hooks need. It cannot show that a hook fires in a session. Setup records the Engram project name in the setup record. When the repository has no `.engram/config.json`, setup offers to write one with the name you give (`node tools/isswf-memory-check.mjs --write-engram-config <name>`); it never overwrites a file, never derives the name from a folder, and you commit the file so every checkout resolves the same project.

On Windows, the Engram Claude plugin runs its hooks through Git Bash and, by default, a "safe mode" there skips saving your prompts; sessions and memories are still saved. The check reports this as `windows-engram-prompt-capture-off`. Setup then offers to turn prompt capture on for the project (`node tools/isswf-memory-check.mjs --enable-engram-prompt-capture`), which sets `ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE` to `0` in `.claude/settings.json` and keeps the rest of that file. The plugin keeps safe mode because Git Bash can stall under enterprise antivirus or EDR, so sending a prompt may get slower. Commit the file so every Windows user of the project gets the setting; anyone who needs safe mode back can set the variable to `auto` in their `.claude/settings.local.json`.

Open the target repository and invoke the setup skill:

| Host | Command |
| --- | --- |
| Pi | `/skill:isswf-setup` |
| Claude Code | `/isswf:isswf-setup` |

Ask to set up this project. Setup detects the repository root, existing configuration and selected runtime before asking questions. It identifies initial setup, existing setup, an available update or an interrupted operation; you do not need to supply paths or commit hashes that it can resolve locally. Migration and recovery still require an explicit request. On an explicit setup request, it also creates or reconciles a small marked isSWF coordinator section in the target root `AGENTS.md`, preserving unrelated content. The section routes explicit coordinator/coordinador or isSWF workflow requests to the canonical coordinator and the actual host guide; it does not turn unrelated tasks into a mandatory pipeline or grant actions. It uses the single selected project setup record as the decision reference. Conflicting or unsafe existing content is reported for manual resolution instead of overwritten. Pi and Claude Code share this `AGENTS.md` entry; no separate `CLAUDE.md` bridge is needed.

Choose local tracking or GitHub tracking if no choice is recorded. Setup also shows the current host's model and supported effort options by role, alongside existing choices or factory defaults. Choose the proposed settings or request role-specific changes. Host-listed models may be unsupported by a particular isSWF executor; setup explains that restriction instead of silently substituting. Pi choices use project-local `.pi/settings.json`, not the legacy executor's models file; Claude-native choices use supported native configuration. Each host has one editable selection owner; the setup record reports approval and application status, not a second model configuration. A retained `models.json` belongs only to legacy attempts that are reconciled with their original pinned runtime and is never a fallback for missing native choices. If discovery or persistence is unavailable in the selected runtime, model selection remains explicitly pending. Model selection does not call a provider or grant costs. GitHub tracking does not grant permission to publish, push, or merge.

The installed resources include a [portable setup preset](../../.agents/skills/isswf-setup/SKILL.md#confirm-portable-factory-defaults) for Linux and Windows. Setup asks you to accept it, retain existing choices or customize roles before changing configuration. It proposes Opus/Sonnet for Claude Code and GPT-6.1 Sol/GPT-6 Luna for Pi, with role-specific effort. The default allows up to three review rounds and two correction cycles per functional unit; it does not require three reviews or grant unlimited actors. Unsupported models or efforts remain pending, never silently substituted. Installation alone does not change host defaults or call a model.

Setup resolves the stable execution/correction limits, supported runtime/isolation, checks and feature delivery policy before normal feature work. For GitHub delivery it records the repository/remote, integration base and feature-branch policy. A later trusted feature start selects the covered commit/push/PR/CI path, not merge or release. An initiative start also covers merging its work into the base branch on green CI. The setup record alone grants none of those actions. As part of the setup you accept, setup also sets `isswf.baseBranch` when the remote's default branch is not `main`, and offers the records-only grant ([what the default flow needs](#what-the-default-flow-needs)). Missing required choices or capability evidence leave setup partial. Initialization defaults are not proof of readiness, and later preflight still checks conditions that can change. Existing settled choices are reused without another setup interview per feature.

Setup also asks once how your application starts, and records what you approve as the `## Start recipe` of `project-setup.md`: the start command, what it needs, how to tell that it is ready, one basic check and how to stop it. It names variables but never stores a secret value. If the project has nothing to start, or you say no or do not answer, setup records that and does not ask again; ask for the recipe whenever you want it. In a project you already set up, the coordinator offers it the first time a job changes the running application. From then on, the worker of such a job can start the application without asking you, but only with the recorded commands, on your machine and with test data, and it stops what it started. Any effect outside the machine needs your permission. These are instructions to the agents: no guard enforces them.

When the project already holds closed initiatives and has no `<state>/retrospective.json`, setup asks once for the first initiative number the closing retrospective rule applies to. It offers the number after the highest existing initiative, with which no earlier closure warns, and writes `{ "schemaVersion": 1, "from": <n> }` only from your answer; answering that every closure counts writes nothing. Setup never infers the number and keeps an existing file unless you ask to change it.

Setup also offers an external directory for Git worktrees when no local choice exists. Accept the sibling layout `../<repo>-worktrees/<feature>` or choose another external directory. Setup derives the absolute root from the primary repository using native paths on Linux and Windows. The choice uses repository-local Git configuration (`isswf.worktreeRoot`), so your personal path is not committed or shared with GitHub. Existing choices are preserved unless you explicitly request replacing them. Coordinators use that location for future authorized worktrees; existing checkouts are not moved automatically. Native Pi task snapshots keep their runs-store layout. This is an agent procedure, not an automatic host hook. During Claude Code setup, record whether its native child interface is verified to bind parallel workers to the approved prepared checkout; an external-root choice or host-managed worktree alone does not prove it. If unavailable or unverified, sequential work can use the assigned checkout, but an explicitly parallel assignment is blocked rather than silently serialized. Do not install/configure hooks or change the approved root to claim support.

Setup creates `.isswf/` when the project has no state directory, and uses an existing `.isswf/` or `.factory/` as it is. A normal setup needs no project runtime pin. It preserves existing model settings and setup decisions unless you explicitly approve changes. Authentication and execution permissions still need to be valid for the work you later request.

A project that already uses `.factory/` keeps it: do not create a second state directory beside it. Moving `.factory/` to `.isswf/` belongs to the legacy path, is needed only before its initialization and happens only on your explicit request. The normal migration path preserves file bytes and supported modes, and refuses dirty state or two active roots. Windows omits directory flushes and therefore does not promise Linux-equivalent directory-entry persistence after power loss; regular-file write, sync, and close failures remain fatal. If a move is interrupted, the project keeps an `.isswf-transition` claim and the setup reports an interrupted operation. Do not delete the claim. Stop other writers, inspect the project and ask to recover the state; recovery proceeds only when the original migration process is provably gone, its claim and journal agree, exactly one state directory exists and its contents are unchanged. It refuses and keeps every file when the process may still be running, the claim is malformed, the directory changed or both directories exist; there is no force-unlock. The [technical installation guide](../installation.md#move-an-existing-factory-to-isswf) lists the steps and results. Recovery is tested with a real terminated migration process through the Node release launcher; the compiled Bun executable is tested on the same interrupted states, not by terminating a Bun process. When a move stopped after the claim was moved aside, a leftover `.isswf-transition-retired-*` directory is removed by `recover-state` if the journal phase is `swapped` or `retired`. For a journal without `phase.json`, or at `done`, the directory is harmless: `recover-state` finds no claim and fails without changing any file, and once you have checked that `.isswf` and the journal are as expected, you may remove it yourself.

## Bound Git evidence for Pi reviews

The native Pi reviewer has `isswf_git_identity`, `isswf_git_diff`, `isswf_git_content` and `isswf_git_search` tools. Dispatch a fresh reviewer with `isswf dispatch --agent pi --role isswf-reviewer`; it supplies the bindings for the canonical repository and full base/candidate commit IDs in `PI_SUBAGENT_EXTENSION_BINDINGS`. The content namespace, `isswf.git-evidence.content/1`, names no paths: the reviewer can read any regular file tracked at the base or candidate commit, including files the change does not touch and a secret a project committed by mistake. The model selects a repository-relative path and the base/candidate slot, plus an optional byte offset and length given together to read part of a file too large to return whole; it cannot select a repository, revision, executable, command, environment or limit. A path is at most 1,024 UTF-8 bytes. Absolute, drive, UNC, backslash and traversal paths and pathspec magic are refused; the lookup is literal, so `app/[id]/page.tsx` names that file and `*` never matches another name. Content is read only from committed trees: exact regular blob bytes are returned with byte count and SHA-256, `absent` is distinct from an empty blob, and symlinks/submodules/other entry types are refused. Raw content is capped at 65,536 bytes, the complete CLI response at 96 KiB and the native result at 192 KiB; the model-visible result carries that metadata and the exact UTF-8 view, so a 65,536-byte ordinary text blob fits, while text dominated by JSON-escaped characters can exceed the native cap and then fails closed without truncation. The invoker verifies canonical base64, byte count and digest, then supplies a fatal-decoded exact UTF-8 view where valid (preserving BOM and line endings) and keeps the verified base64 bytes in the result details for a native consumer; only bytes that do not decode stay base64-only in the model-visible text. The diff namespace allows at most 192,000 raw patch bytes and a separate 256 KiB response; its full native result is capped at 512 KiB. Missing or malformed bindings fail closed. A reviewer must invoke the relevant tool and use its exact returned evidence; invoker integrity computations are not attributed to the reviewer. The public CLI requires complete binding JSON and stdin EOF within 2 seconds, with at most 16,384 input bytes. Each review is a fresh dispatch with its own binding. See the [Pi host guide](../../.agents/hosts/pi.md#bound-identity-committed-diff-and-file-content-for-pi-reviewers) for the dispatch binding and limits.

The native Pi researcher and planner load the same four tools, read-only. When a writer may change the checkout during their run, the coordinator gives them a detached worktree at the base as their checkout (not write-protected; the children have no file-writing tool); a source read from the live checkout is reported as such.

Use these tools only on a coordinator-approved repository with the author stopped and no untrusted writer changing it. They disable external diff/text conversion and source Git attributes from the bound candidate commit rather than dirty working-tree attributes. The binding refuses a repository whose local Git configuration sets an executable or external key (for example `core.fsmonitor`, `core.sshCommand`, `filter.*` or an include), but accepts `core.hooksPath`: its Git calls are read-only and run no hooks. This is an operational read-only boundary, not an operating-system sandbox: filesystem races and blocking OS calls remain outside the guarantee. A hostile or concurrently mutable repository needs separately verified protected input; passing these tests is not proof of isolation. The shared [bound review evidence](../../.agents/hosts/bound-review-evidence.md#operational-boundary) reference records the boundary.

## Bound Git evidence for Claude Code reviews

The Claude Code reviewer can use `identity`, `diff`, `content` and `search` tools that read only the base and candidate commits the coordinator names. `isswf dispatch --agent claude --role isswf-reviewer` launches the reviewer through acpx and gives its MCP server the binding in the record directory's `mcp-config.json`, with `ISSWF_GIT_EVIDENCE_BINDINGS` set only for that process. A direct Agent-tool dispatch is refused, and a review started inside an existing Claude session has no binding, so its tool calls fail. Do not export the variable in your shell: every Claude session started from that shell would then be bound to the same candidate.

Claude Code cuts off long MCP output beyond its token limit (default 25,000 tokens), so the no-partial-evidence guarantee holds only when the coordinator sets `MAX_MCP_OUTPUT_TOKENS=100000` in the same review process. The server itself refuses results over 98,304 bytes or over 50,000 rendered characters — Claude Code saves a longer text result to a session file a bound reviewer cannot Read — and delivers a diff as numbered chunks, each with its offset, byte count and SHA-256 plus the whole patch's byte count and SHA-256; a chunk whose bytes are valid UTF-8 returns that text, and only a non-UTF-8 chunk stays base64-only. A file too large for one call is refused with the way to read it in parts: `offset` and `length`, where a `length` of 24,000 bytes always fits. The patch is complete only when the chunks concatenate to that digest. Any `[OUTPUT TRUNCATED` marker or incomplete read is a failure. Both the server and the Pi tools check every successful result's bound repository, commits and binding digest, and for diff and content its byte count and SHA-256, before returning it; a refusal may omit these fields but must not contradict them. Like the Pi tools, this is an operational read-only boundary, not an operating-system sandbox. The [Claude Code host guide](../../.agents/hosts/claude-code.md#bound-identity-committed-diff-and-file-content-for-claude-reviewers) and the [bound review evidence](../../.agents/hosts/bound-review-evidence.md) reference have the limits and binding rules.

## Explicitly update an installed host package

A development request or version notice does not update the host. Inspect only already-installed, version-matched host documentation/source and directly read relevant registration/configuration files. Never execute an unverified shim, wrapper, auto-provisioning launcher or host command merely for inspection—not even `--help`, `--version`, `list` or package inventory. Run an inspection command only when its pre-existing direct executable path and version-matched source/docs establish it is side-effect-free. If that safe path or evidence is unavailable, leave inspection pending and refuse the update. A source checkout or Claude `--plugin-dir` override is not an installed package and must not be used as a shortcut.

Identify the exact package/plugin, manager-owned source, current/proposed version, every matching registration and source/ref, full mutation set, and all projects affected before confirmation. Refuse if affected work is active or unknown, or if scope/mutation effects cannot be fully established. User/global scope can affect other projects; local project status does not prove they are idle.

After confirmation, use only the package-specific command:

```sh
pi update --extension <exact-configured-source>
claude plugin update --scope <user|project|local|managed> <exact-plugin-id>
```

Determine supported syntax from already-installed, version-matched documentation/source; do not launch an unverified command to obtain help. Bare `pi update` updates Pi itself by default, not the isSWF package. For Claude, use the observed registration scope, not ambiguous auto-detection; refreshing or switching a marketplace is a separate confirmed operation. Do not update unrelated packages or alter project pins, model choices or other settings.

Pi 1.5.0's installed package-manager source shows that `pi update --extension <source>` matches package identity across both user and project settings; npm identity ignores package version and Git identity ignores ref. The argument does not select one registration. Enumerate all matching records, scopes, exact sources/refs and resulting mutation effects. Pi rejects `--local` for update; do not invent a scope flag or change settings to narrow the selection. For example, user `git:example.invalid/team/isswf@stable` and project `git:example.invalid/team/isswf@preview` are the same repository identity: a matching update can include both. If the request covered only the project entry, refuse; proceed only after presenting both registration effects and obtaining explicit confirmation plus affected-work evidence for both. If version-matched source, a match, or the mutation set cannot be safely verified, refuse.

Manager success does not prove the current session loaded the new package. Reload/restart or a new session is a separate reconciliation step. Host-managed updates do not guarantee retention of the immediately previous version; previous-version retention and cleanup are unsupported/deferred. Do not run `pi remove`, Claude uninstall, copy caches, or delete old versions as cleanup. The current project's existing setup record may note only locally observed package usage; it is not a native project pin or shared registry.

## Update the legacy path, then migrate a project

The migration procedure below applies only when the operator explicitly selects the existing legacy runtime path. For that work, update the package/plugin through the host manager first. Then ask setup:

> Check what would change if I updated this project. Do not apply it yet.

Updating the installed package does not update every project's records. Each project keeps its selection until you explicitly migrate it.

Before migrating, save the affected files in Git and finish or reconcile running work. Legacy attempts that are still open, such as a submitted pull request without a confirmed result or a pending recovery review, block the migration. Close them with the version that started them first; the inspection result names that version. Run that version's retained tools directly, as the [installation contract](../installation.md) describes, because the current launcher no longer runs them. The migration checks the proposed change, keeps the previous version, and records how to recover. Do not delete retained versions or interrupted-operation records to force an update.

For exact commands, rollback, and recovery, use the [technical installation guide](../installation.md).

### Move the identity allowlist

isSWF reads the identity allowlist that `isswf-integrate` checks before it merges a job only from `allowed-identities.json` in the project's state directory. Earlier versions read `.github/allowed-identities.json`, a path a project may use for its own identity guard. If the project keeps its isSWF allowlist there, the job merge refuses with `identity-allowlist-moved` until you move it:

1. Move the file into the state directory, keeping its contents: `git mv .github/allowed-identities.json .isswf/allowed-identities.json`, or `.factory/allowed-identities.json` in a project that still uses `.factory/`.
2. Update any workflow or hook of your own that reads the old path.
3. Commit the move.

A `.github/allowed-identities.json` that is valid JSON of another schema is the project's own; isSWF ignores it and you do not need to move it. One that does not parse could be a damaged isSWF allowlist, so the job merge refuses with `identity-allowlist-unreadable` until you repair it (or remove it, if it is not an isSWF file). A project without an isSWF allowlist has no identity rule.

## Remove the integration

Use `pi remove` or Claude Code's plugin manager. Removing the integration does not remove your project's `.isswf/`, migration records, or retained factory versions.

Continue with [your first request](https://github.com/iseoane/isSWF/blob/main/docs/en/getting-started.md).
