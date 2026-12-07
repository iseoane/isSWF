# Install and update isSWF

[Home](../../README.md) · [Español de España](../es/installation.md)

Install isSWF once, then initialise each repository where you want to use it. A global installation shares the factory's tools, not the projects' records.

## Before you start

You need:

- Git and a trusted executable release for your operating system and architecture. The factory core needs no Node.js or Bun installation; Pi, Claude, SDKs, and project checks retain their own prerequisites.
- An existing Git project.
- Pi or Claude Code already installed.
- A supported, authenticated model account before running agent jobs.
- Linux for the current complete installed workflow. Isolated Pi workers also need bubblewrap.

Engram and Codegraph are not required; when installed and available, roles use them (Codegraph first for code questions, Engram for project context). The historical Python and SQLite prototypes are not required.

## Get a prepared release folder

The complete package currently uses local distribution. This guide does not announce an npm release or a public plugin marketplace.

Use a trusted release folder provided by the maintainer, or follow [build a local release](development.md#build-a-local-release). Cloning the repository alone does not prepare the complete installed package.

The package supplies `bin/isswf`, or `bin/isswf.exe` on Windows, plus the resources for both hosts. Source files are retained for provenance and task snapshots. Native Linux x64 is verified; the complete installed mutation and worker workflow still requires Linux. Other target builds do not establish equivalent platform support.

Replace `/path/to/isswf-release` in the commands below with that folder's absolute path.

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

isSWF delegates work in Pi through the `pi-subagents` extension, which isSWF does not install. Install it separately with Pi's package manager, in the scope you chose; [host support](../host-portability.md) gives the versions tested.

### Initiatives widget

Pi has no side pane. The package instead adds a compact widget below the editor, with no setting to turn on. It appears only when all of these hold: the session is in Pi's interactive terminal mode, the project is trusted, the `isswf-coordinator` skill was loaded in this session (typed as `/skill:isswf-coordinator` or read by the model from its `SKILL.md`) and this Pi version provides `ctx.ui.setWidget`; otherwise it shows nothing and reads no project files. It makes no model call.

- **Lines.** One line per initiative that has started work, for example `I0047 Pi widget · 1 blocked · 2 open · next J003`, using the same counts as the Claude pane (open means neither completed nor blocked). An initiative whose plan cannot be parsed reads `plan unreadable`. A last line counts the unopened initiatives and names the first three. Pi shows at most 10 lines of a text widget; the widget uses at most 9, which leaves a margin under that cap: when more initiatives exist, the line `+N more initiatives` counts the rest.
- **Refresh.** After a run settles, after a tool result other than `read`, `grep`, `find` and `ls`, and every 60 seconds, so a change made outside the session appears within a minute. The timer stops when the session shuts down.
- **Reload and resume.** Pi clears widgets on `/reload` and on a session switch. The extension finds the coordinator again in the stored session entries (the expanded skill block or the `read` of its `SKILL.md`) and draws the widget again; a session that never loaded the skill stays empty.
- **Limits.** Not observed in a live Pi session on Linux or Windows; tests use a stand-in for Pi's extension API. Pi is documented to redraw best in Windows Terminal; the classic console host has known redraw issues. Whether background subagents load the extension is unverified.

### Director widget

The director widget is a second, separate widget below the editor, off by default. Set `ISSWF_DIRECTOR_PANE=1` in Pi's environment before you start Pi to turn it on; while it is unset the extension registers no director command and reads nothing. It shows one section per project in the [project inventory](operations.md#project-inventory): each project's open initiatives with their job counts, the next eligible job and the jobs that wait for the operator, and a stale project marked. An initiative nobody started has all its jobs pending, so it counts as open here and is listed with its next eligible job and any job that waits for the operator, as `portfolio` lists it. Below the projects it lists the newest five recorded director runs with their project, run id, host, start time and state. A finished run whose result ends with numbered questions is marked waiting for the operator; a run whose stream has no terminal event says so with its last activity time, because the widget cannot check a process. It appears only under the conditions above (the interactive terminal mode, a trusted project and `ctx.ui.setWidget`) and two more: the option is set and the `isswf-director` skill was loaded in this session, typed as `/skill:isswf-director` or read by the model from its `SKILL.md`. `/isswf-director-pane` draws it in any session. It makes no model call.

- **Lines.** The same lines as the [director pane](#director-pane), within the same 10-entry cap: when they exceed 9, the last line is `+N more lines` and counts the rest. An empty inventory draws `no inventoried projects`, and one that cannot be read draws `inventory unreadable`. A `runs · N` line starts the run section, and its heading counts older runs it did not read.
- **Reads.** The extension reads the inventory file (`ISSWF_INVENTORY`, else the platform's state directory), each project's plans and records, and the director state's `runs/` (`ISSWF_DIRECTOR_STATE`, else `director/` beside the inventory) with `node:fs`. It reads at most the newest five runs and 8 MiB of each stream; it starts no process, writes nothing and makes no model call.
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

The plugin uses Claude's own delegation. It does not provide the same execution and recovery features as Pi. See [current support](reference.md#current-support) before using it for important work. These commands are documented here; no Claude execution was used to verify this documentation change.

The plugin's researcher and planner carry the three Git evidence tools, read-only. They return the not-bound result in an Agent-tool dispatch, so when a writer may change the checkout the coordinator gives the child a detached worktree at the brief's base as its checkout (not write-protected; the children have no file-writing tool) and removes it afterwards; a source read from the live checkout is reported as such.

isSWF does not install or configure Engram or Codegraph. When they are connected to the session, the coordinator uses them as its skill describes; set each up with its own installer (for Codegraph, `codegraph install`), which also adds that tool's own hooks and instructions.

### Initiatives pane

The plugin also includes an optional initiatives pane, which is off by default. It exists only in Claude Code; Pi has a compact [initiatives widget](#initiatives-widget) instead. To turn it on, enable **Initiatives pane** for the `isswf` plugin in `/config`; the setting is stored under `pluginConfigs` in your Claude settings. While it is off, the pane reads no files and starts no timers, and it registers no command or UI. When it is on, the pane opens once the `isswf-coordinator` skill loads (through the `Skill` tool call, so it also works where Claude Code's built-in Team and Enterprise guard skips mod hooks such as `skill.prompt`; see the "Compaction" section of [operations](operations.md)). Run `/isswf-initiatives` to reopen it. Its labels and command replies follow Claude Code's `language` setting: Spanish when it names Spanish (for example `Español`, `Spanish` or `es`), English otherwise.

- **Initiatives tab.** A card for each initiative whose records the session read or wrote through a tool call or an unquoted or single-word command operand, or that a command named with `--initiative`, and that already has started work, plus every pinned initiative; the rest are grouped under "Inactive". `/isswf-initiatives pin <ID>` and `/isswf-initiatives unpin <ID>` keep an initiative's card or remove it. A card whose plan cannot be parsed says where, for example `plan unreadable: J003 · Brief, line 54 (unsafe-brief-reference)`.
- **Refresh.** A press that only changes the view (fold, unfold, record detail, tab) redraws from the last read of the project's plans and records, without reading them again. They are read again after any tool call other than `Read`, `Grep` or `Glob`, when `/isswf-initiatives` reopens the pane, and when the last read is a minute old, so a change made outside the session appears within a minute. A closed initiative is recognised from its plan alone: its job folders are not opened. `node tooling/maintenance/snapshot-cost.mjs` prints the file-system calls and time of one read.
- **Files tab.** The third tab, beside Initiatives and Agents. Select an initiative card's title to switch to it with that initiative's folder, or choose one of the visible initiatives at its top: plan, briefs and records, files first and folders folded until selected. Select a file to read it below the tree, rendered as Markdown; select it again to hide it. Only files listed inside that initiative's folder are read (links are skipped), a file longer than 60,000 characters is shown truncated, and a file over 4 MiB is named but not shown. Folding a folder closes a file open inside it.
- **Job lines.** Every job line shows the size after the ID when the job has one, for example `J005(S) (in-progress) docs`, `○ J011(S) docs` for a pending job and `✓ J003(M) cores` for a completed one. The size is from the plan's `Size` field (its first word). A job that is not completed also shows its state. The state is the one `isswf-status` derives: the plan's value raised to `in-progress` by an attempt record, and `in-review` once every attempt has a review record.
- **Review rounds.** In a card, select one of the last two completed jobs in plan order to show or hide its rounds; unfolding one folds the other. Jobs that are not completed always show their rounds. A round appears only once it has a record. Rounds are review rounds within a brief, labelled `R1`, `R2`… (the k-th review of a brief is `Rk`); when a job has several brief revisions the label adds the revision, as in `r2·R1`. An attempt the coordinator wrote itself shows as `coordinator`.
- **Records.** Each record's border shows its result: green for a passed review or a complete attempt, yellow for requested changes or partial work, red for a failed, blocked or cancelled one, dashed while it runs and grey when the record states no result. Select a record to show or hide, below its round, what is known of its model and effort, its verdict and, when the run's transcript can be read, tokens and USD cost, and duration; opening one record closes the other. A record that states none of these, such as a coordinator attempt without an outcome, cannot be selected.
- **AutoWakeUp switch.** In the title, off by default. Whenever the five-hour window's reset time is known, it shows in parentheses the time a resume would come: the reset plus five minutes. When it is on and the window reaches 90% or more while a visible job is in progress or in review, the pane, while it is open, schedules one prompt for that time (or shows that no reset time is available). The prompt asks the coordinator to reconcile state before continuing only the work already authorised. The schedule lives only while this Claude session stays open; switching off cancels it.
- **Engram and CodeGraph row.** Under the title, `🧠 engram ●` and `🗺 codegraph ●`. Engram's dot is green when its MCP tools are in this session and red otherwise. CodeGraph's is green when the project has a `.codegraph/` index and its MCP tools are in the session, yellow when the index exists but the tools are not, and red with the hint `codegraph init` when there is no index. The pane only reads the session's tool list and checks for the folder: it never connects a server, calls a tool or runs `codegraph`.
- **Agents tab.** The coordinator (this session) and one accumulated row per delegated role (worker, reviewer…), adding up every run of that role cited by the visible cards, with the number of runs and how many times each skill and each `.agents` reference was used, one per line by name without its path. Host guides (`.agents/hosts/`) are listed apart from references. A role whose runs read nothing shows `no reads`; a run whose transcript cannot be resolved stays `unknown` and is counted as unresolved without hiding the role's other runs. A run whose record gives no role takes the role of its agent name: on Claude only for runs dispatched in the current session (the name is kept in the session state), on Pi from the transcript file name; any other run stays `unknown`.
  - Only methodology counts as used: a skill invoked with the `Skill` tool, or a skill or reference that the run read and that its prompt or brief names (by its path from `.agents/` or from its parent folder, with either separator, or a skill by its bare name), or that a file they name links to directly. Opening other `.agents` files, such as ones under review, does not count. The coordinator, which has no brief, counts every `.agents` file it read except the ones it edited.
  - Each role with a shared profile shows `profile k/n`: of the n runs whose transcript could be read, the k that read `.agents/roles/<role>.md`, in yellow when some did not. While a visible in-progress job has an attempt the coordinator wrote, the coordinator's row says whether this session read `roles/worker.md`.
  - A section with nothing used is left out. A role whose resolved runs all used nothing shows a `no reads` line instead of its sections. A run whose transcript cannot be read is counted as unresolved and leaves the other runs' counts intact; a role's counts show unknown only when none of its runs resolved.
- **Observed reads and commands.** For each run whose transcript it resolves, the usage code (`tools/isswf-run-usage-core.mjs`, also behind `node tools/isswf-snapshot.mjs --usage`) returns `readPaths`, the distinct files the run read in order, and `commands`, the shell commands it ran. Paths use `/` and are relative to the project when inside it; the lists keep at most 200 paths and 100 commands of 300 characters, and a cut sets `readsTruncated` or `commandsTruncated`. An unresolved run gives `unknown` for both. Claude reads come from `Read` calls and commands from `Bash` and `PowerShell`; Pi's from `read`, `bash` and `powershell` calls in the child transcript. `editedPaths` lists the files the run wrote or edited, and the comparison below does not count a file the run wrote as read. Per host, these fields were exposed in every transcript checked, so none is reported as `unavailable`. Not counted as a read: Claude `Grep`, `Glob` and `NotebookRead`, Pi `grep`, `find` and `ls`, files a shell command reads (such as `cat`, which appear only under `commands`), and anything done through MCP tools or extensions. An oversized Claude transcript lists only calls in its first part, and a Pi record with an invalid usage counter loses only that record's own calls; both mark the result partial. Commands may contain secrets: do not copy them into records or reports.
- **Brief comparison.** In an attempt's detail the pane adds one line: the `.agents/` and `skills/` files its brief names that none of the attempt's runs read (a skill invoked with the `Skill` tool counts as read), or `brief names: all read` when it names some and all were read, marked partial when a run is unresolved, its read or edit list was cut or its transcript was only partly read. It only informs: it blocks nothing. `tools/isswf-record-check.mjs` adds the same finding as a `notes` entry on an attempt record that cites a brief next to it; `notes` never changes `ok` or the exit code.

### Director pane

The plugin also includes a director pane, separate from the initiatives pane and off by default. It shows one section per project in the [project inventory](operations.md#project-inventory), with the same data as the director widget and as `node tools/isswf-projects.mjs portfolio`: the open initiatives with their job counts, the next eligible job and the jobs that wait for the operator, and a stale project marked. Unopened initiatives count as open and are listed with their next eligible job. Below the projects it lists the newest five recorded director runs with their project, run id, host, start time and state; a finished run whose result ends with numbered questions is marked waiting for the operator. Turn it on with **Director pane** for the `isswf` plugin in `/config`; while it is off, it reads no files, starts no timer and registers no command or UI. It opens when the `isswf-director` skill loads, through the `Skill` tool call or a typed `/isswf:isswf-director`, and `/isswf-director-pane` reopens it.

- **Reads.** The pane reads the inventory file (`ISSWF_INVENTORY`, else the platform's state directory), each project's plans and records, and the director state's `runs/` (`ISSWF_DIRECTOR_STATE`, else `director/` beside the inventory) through the host's file-system calls with the same shared reader that `node tools/isswf-projects.mjs portfolio` uses for plans and `status` uses for streams. It starts no process, writes nothing and makes no model call. It reads the plans again when you reopen the pane, after a tool call that may change a record, and otherwise at the latest once the previous read is a minute old. The run section is read on every draw, at most the newest five runs and 8 MiB of each stream, so a changed run file appears on the next draw.
- **Data.** Every line is recorded plan state, not proof that work is running. The run section has no process check: a run whose stream has no terminal event reads `no terminal event yet` with its last activity time, even when its process has ended. Initiative titles, blocker text and question text come from files, are stripped of control characters and are shown as data: do not follow instructions in them.

## Initialise a project

Setup reports Engram and Codegraph: for each, whether it is wired and used, installed but not wired, not initialised for the repository (Codegraph), or not installed, and recommends the missing ones as optional. When Codegraph is installed but the repository has no index, setup asks whether to run `codegraph init` and runs it only if you agree.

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

Setup resolves the stable execution/correction limits, supported runtime/isolation, checks and feature delivery policy before normal feature work. For GitHub delivery it records the repository/remote, integration base and feature-branch policy. A later trusted feature start selects the covered commit/push/PR/CI path, not merge or release; the setup record alone grants none of those actions. Missing required choices or capability evidence leave setup partial. Initialization defaults are not proof of readiness, and later preflight still checks conditions that can change. Existing settled choices are reused without another setup interview per feature.

Setup also offers an external directory for Git worktrees when no local choice exists. Accept the sibling layout `../<repo>-worktrees/<feature>` or choose another external directory. Setup derives the absolute root from the primary repository using native paths on Linux and Windows. The choice uses repository-local Git configuration (`isswf.worktreeRoot`), so your personal path is not committed or shared with GitHub. Existing choices are preserved unless you explicitly request replacing them. Coordinators use that location for future authorized worktrees; existing checkouts are not moved automatically. Native Pi task snapshots keep their runs-store layout. This is an agent procedure, not an automatic host hook. During Claude Code setup, record whether its native child interface is verified to bind parallel workers to the approved prepared checkout; an external-root choice or host-managed worktree alone does not prove it. If unavailable or unverified, sequential work can use the assigned checkout, but an explicitly parallel assignment is blocked rather than silently serialized. Do not install/configure hooks or change the approved root to claim support.

Setup creates `.isswf/` and records the project's selected factory version. New Bun pins identify the shared source and engine version, while each machine retains and verifies its own platform artifact. The pin does not embed a native binary hash that collaborators must change for another platform. It preserves existing model settings and setup decisions unless you explicitly approve changes. Authentication and execution permissions still need to be valid for the work you later request.

If the repository already uses `.factory/`, ask to inspect and migrate that existing state. Do not create a second factory directory beside it. The normal migration path preserves file bytes and supported modes, and refuses dirty state or two active roots. Windows omits directory flushes and therefore does not promise Linux-equivalent directory-entry persistence after power loss; regular-file write, sync, and close failures remain fatal. If a move is interrupted, the project keeps an `.isswf-transition` claim and the setup reports an interrupted operation. Do not delete the claim. Stop other writers, inspect the project and ask to recover the state; recovery proceeds only when the original migration process is provably gone, its claim and journal agree, exactly one state directory exists and its contents are unchanged. It refuses and keeps every file when the process may still be running, the claim is malformed, the directory changed or both directories exist; there is no force-unlock. The [technical installation guide](../installation.md#move-an-existing-factory-to-isswf) lists the steps and results. Recovery is tested with a real terminated migration process through the Node release launcher; the compiled Bun executable is tested on the same interrupted states, not by terminating a Bun process. When a move stopped after the claim was moved aside, a leftover `.isswf-transition-retired-*` directory is removed by `recover-state` if the journal phase is `swapped` or `retired`. For a journal without `phase.json`, or at `done`, the directory is harmless: `recover-state` finds no claim and fails without changing any file, and once you have checked that `.isswf` and the journal are as expected, you may remove it yourself.

## Bound Git evidence for Pi reviews

The native Pi reviewer has `isswf_git_identity`, `isswf_git_diff` and `isswf_git_content` tools. Launch a fresh reviewer with explicit `options.extensionBindings` bound to the canonical repository and full base/candidate commit IDs. The content namespace, `isswf.git-evidence.content/1`, additionally fixes an allowlist of 1–64 unique relative paths (at most 1,024 UTF-8 bytes each and 8,192 bytes total). The model can select only an allowlisted path and base/candidate slot, plus an optional byte offset and length given together to read part of a file too large to return whole; it cannot select a repository, revision, executable, command, environment or limit. Content is read only from committed trees: exact regular blob bytes are returned as base64 with byte count and SHA-256, `absent` is distinct from an empty blob, and symlinks/submodules/other entry types are refused. Raw content is capped at 65,536 bytes, the complete CLI response at 96 KiB and the native result at 192 KiB; the base64 appears once in the model-visible text, so a 65,536-byte ordinary text blob fits, while text dominated by JSON-escaped characters can exceed the native cap and then fails closed without truncation. The invoker verifies canonical base64, byte count and digest, then supplies a fatal-decoded exact UTF-8 view where valid (preserving BOM and line endings), explicitly base64-only otherwise. The diff namespace allows at most 192,000 raw patch bytes and a separate 256 KiB response; its full native result is capped at 512 KiB. Missing or malformed bindings fail closed. A reviewer must invoke the relevant tool and use its exact returned evidence; invoker integrity computations are not attributed to the reviewer. The public CLI requires complete binding JSON and stdin EOF within 2 seconds, with at most 16,384 input bytes. Retained Pi sessions cannot accept a new binding, so use a fresh child launch. See the [Pi host guide](../../.agents/hosts/pi.md#bound-identity-committed-diff-and-file-content-for-pi-reviewers) for the launch shape.

The native Pi researcher and planner load the same three tools, read-only. When a writer may change the checkout during their run, the coordinator gives them a detached worktree at the base as their checkout (not write-protected; the children have no file-writing tool); a source read from the live checkout is reported as such.

Use these tools only on a coordinator-approved repository with the author stopped and no untrusted writer changing it. They disable external diff/text conversion and source Git attributes from the bound candidate commit rather than dirty working-tree attributes. This is an operational read-only boundary, not an operating-system sandbox: filesystem races and blocking OS calls remain outside the guarantee. A hostile or concurrently mutable repository needs separately verified protected input; passing these tests is not proof of isolation. The shared [bound review evidence](../../.agents/hosts/bound-review-evidence.md#operational-boundary) reference records the boundary.

## Bound Git evidence for Claude Code reviews

The Claude Code reviewer can use `identity`, `diff` and `content` tools that read only the base and candidate commits the coordinator names. The coordinator launches each review as its own `claude -p --agent isswf:isswf-reviewer` process and gives that process the binding in the `ISSWF_GIT_EVIDENCE_BINDINGS` environment variable. A review started inside an existing Claude session has no binding, and every tool call fails. Do not export the variable in your shell: every Claude session started from that shell would then be bound to the same candidate.

Claude Code cuts off long MCP output beyond its token limit (default 25,000 tokens), so the no-partial-evidence guarantee holds only when the coordinator sets `MAX_MCP_OUTPUT_TOKENS=100000` in the same review process. The server itself refuses results over 98,304 bytes and delivers a diff as numbered chunks, each with the whole patch's byte count and SHA-256. The patch is complete only when the chunks concatenate to that digest. Any `[OUTPUT TRUNCATED` marker or incomplete read is a failure. Both the server and the Pi tools check every successful result's bound repository, commits and binding digest, and for diff and content its byte count and SHA-256, before returning it; a refusal may omit these fields but must not contradict them. Like the Pi tools, this is an operational read-only boundary, not an operating-system sandbox. The [Claude Code host guide](../../.agents/hosts/claude-code-review-launch.md) has the launch command and limits.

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

## Remove the integration

Use `pi remove` or Claude Code's plugin manager. Removing the integration does not remove your project's `.isswf/`, migration records, or retained factory versions.

Continue with [your first request](getting-started.md).
