# I0102 J001: acpx pilot report and estimate

Date: 2026-12-14. Linux only; the Windows run is pending (operator-run). Probes ran from a scratchpad install, outside the repository: acpx 0.26.0 (`node node_modules/acpx/dist/cli.js`), Pi 1.10.0, Claude Code 2.1.346. Raw NDJSON output stayed in the session scratchpad (`runs/`); the observations below are what this report relies on.

## Probes and observations

| # | Probe | Observed |
| --- | --- | --- |
| 1 | `acpx --format json --model nan/deepseek-v4-flash pi exec 'Reply PONG'` | Works (25 s, rc 0). The model reached Pi (`currentModelId nan/deepseek-v4-flash`). Pi exposes config options `model` and `thought_level` (`off` … `xhigh`). No token usage in the stream. |
| 2 | `pi exec --config-option thought_level=low` | acpx sends `session/set_config_option` for model and `thought_level`; effort selection works for Pi. |
| 3 | `--model haiku claude exec 'Reply PONG'` | Works (5 s, rc 0). Full usage on the final result (`inputTokens`, `outputTokens`, cache read/write, total), cost in USD and rate-limit windows. Claude exposes `model`, `effort` (`low` … `max`), `fast` and `mode` (`default`, `acceptEdits`, `plan`, `auto`, `bypassPermissions`). |
| 4 | `--deny-all` and a prompt to write a file, both agents | **Both wrote the file.** Pi sent a `write` tool call and no permission request. Claude started in `mode auto` and resolved the write natively without asking. acpx permission flags are not a sandbox by themselves. |
| 5 | Claude with `--config-option mode=default --deny-all`, same prompt | Write denied (rc 5, `session/request_permission` for "Write probe2.txt", agent replied FAILED). Claude's read-only enforcement works when the session mode is set explicitly. |
| 6 | `--mcp-config` with `tools/git-evidence-mcp.mjs` (format: `mcpServers` array with `name`) | Claude: the three `mcp__isswf_git_evidence__*` tools are present. Pi: NONE. pi-acp 0.0.36 README: MCP servers "are accepted in ACP params … but not wired through to pi". Pi loads its own extensions from settings and packages in RPC mode, so the existing isSWF Pi extensions are the route for Pi. |
| 7 | Pi as coordinator: Pi runs `acpx … claude exec` through its bash tool | Works: Pi returned `PONG-FROM-CLAUDE`. A coordinator only needs a shell. |
| 8 | Adapter resolution | Probe sessions reported `pi-acp 0.0.33` while 0.0.36 was installed beside acpx: acpx used an `npx` cache copy, contrary to "an adapter installed alongside takes precedence". Claude reported `claude-agent-acp 0.117.1`. The adapter version is not under our control unless configured, and must be recorded per run. |
| 9 | `--timeout 8` on a long prompt | Inconclusive: the run ended in 6 s with rc 0 (Haiku finished first). Cancellation still needs a probe. |

Not probed: Windows; cancellation; Pi bound-review bindings through pi-acp (environment pass-through of `PI_SUBAGENT_EXTENSION_BINDINGS` or a replacement); whether `isswf` Claude plugin hooks load in an acpx Claude session (acpx loads project and local settings, not user settings).

## What this means for isSWF

- **Transport:** one command launches Claude and Pi with model and effort, from any agent with a shell (probes 1–3, 7). This can replace `tools/isswf-pi-launch.mjs`, `tools/isswf-review-launch.mjs` and the cross-host review route.
- **Authority stays ours:** handoff, digest, selection, worktree and ledger checks move into one isSWF command that calls acpx; acpx validates none of them.
- **Read-only roles need per-agent enforcement:** Claude through `mode=default` plus a deny policy (probe 5); Pi through its own extensions and tool allowlist (probe 4). Each new agent needs its own proven read-only mechanism, or it cannot be a reviewer.
- **Bound evidence tools differ per agent:** MCP for Claude and most ACP agents (probe 6); the Pi extension for Pi.
- **Usage data differs per agent:** Claude reports it in the stream; Pi does not, so `tools/pi-jsonl-projection.mjs` (or Pi's session file) stays for Pi.
- **Versions pinned per release** (operator decision, replaces floating): each isSWF release pins acpx and each adapter; the release procedure updates them to the latest versions and the release ships only when the delegation tests pass. Each run record still states the resolved versions, because probe 8 shows acpx can pick a cached adapter instead of the pinned one.
- **Host hooks become reinforcement:** on Claude and Pi the existing guards can refuse a raw `acpx` call that bypasses the isSWF command; on agents without hooks a bypass is detectable afterwards, not preventable.

## Estimate of the final project (Claude and Pi)

Sizes follow the plan scale (XS, S, M). Order is dependency order.

| Job | Size | Content |
| --- | --- | --- |
| 1 | M | `isswf dispatch` command over acpx: role → agent, model and effort mapping per agent (`effort` for Claude, `thought_level` for Pi), the existing dispatch-guard conditions as preconditions, worktree `cwd`, NDJSON capture into the run record, resolved acpx and adapter versions. Reuses `tools/isswf-dispatch-guard-core.mjs`. |
| 2 | S | Read-only enforcement per agent: Claude `mode=default` with a deny policy and tests; Pi through the isSWF extensions; refuse a reviewer launch on an agent with no proven mechanism. |
| 3 | S | Bound evidence tools: MCP config for Claude; Pi bindings through pi-acp (probe first). |
| 4 | S | Usage and cost into the run ledger: Claude from the stream, Pi through the existing projection. |
| 5 | S | Version policy: acpx and adapters pinned in the package, explicit adapter resolution (no `npx` cache), a release step that bumps them to the latest versions and runs the delegation tests, and the command-guard allowance to install the pinned versions. |
| 6 | M | Migration: Claude and Pi coordinators use only `isswf dispatch` (single route, operator decision); host hooks refuse raw `acpx` and the old launchers; bilingual guides and tests. |
| 7 | M | Removal of what the single route no longer uses. Candidates, each confirmed by its callers before removal: `tools/isswf-pi-launch.mjs`, `tools/isswf-review-launch.mjs`, `tools/isswf-parallel-workers*.mjs`; Claude subagent definitions `agents/isswf-*.md` and the Agent-tool sections of `.agents/hosts/claude-code*.md`; the `pi-subagents` prerequisite and `pi.subagents.agents` in `package.json`; the Pi and Claude dispatch-guard hook entry points once their conditions live in `isswf dispatch`; `tools/token-native-claude*.mjs` if Claude usage comes from the stream; `routes` in `dispatch-selection.json`; their tests and guide sections. Kept: `tools/pi-jsonl-projection.mjs` (Pi reports no usage) and the Pi extensions that enforce read-only and bound evidence. |
| 8 | S | Windows verification of jobs 1–7 (operator-run), plus the cancellation probe. |

Total: 8 jobs (3 M, 5 S). Jobs 2–5 can run in parallel after job 1; job 7 follows job 6. Risk: acpx and its adapters are 0.x, so a release-time update can change behavior; the release tests of job 5 contain that risk.

## Each additional agent (later)

About one S job per agent: model and effort mapping, a proven read-only mechanism, the bound-evidence route, usage extraction and a Linux plus Windows smoke run. An agent with no enforceable read-only mode can be a worker or coordinator, not a reviewer, until it has one.

## Open decisions for the operator

1. Plan the final project as a new initiative with the jobs above, or wait for the Windows run first (recommended: run Windows probes 1, 3, 5 and 7 first; it is one short session).
2. Decided 2026-12-14: one route, `isswf dispatch`; job 7 removes what it replaces.
