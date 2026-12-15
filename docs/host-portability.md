# Host support: Pi and Claude Code

isSWF supplies shared methodology on native Windows and Linux. Every delegation to an isSWF role (worker, reviewer, researcher or planner) uses `isswf dispatch` (`node <factory-root>/tools/isswf-dispatch.mjs`) over the pinned acpx installation on Pi and Claude Code. Host hooks and guard extensions refuse direct `Agent`-tool or `subagent` role dispatch, raw `acpx` shell commands and `tools/isswf-pi-launch.mjs`. Neither installation, configuration nor skill discovery authorises a model call.

## Shared instructions and entry points

Both hosts read `.agents/skills/` and `.agents/roles/`. Role profiles live in `.agents/hosts/pi/agents/` for Pi and `.agents/hosts/claude/agents/` for Claude, and `isswf dispatch` reads them from there; Claude's `skills/` and `.claude-plugin/` remain thin wrappers around the shared methodology. Do not copy the methodology or build another dispatcher for a new host.

Role model and effort selections live in `<selected-state>/dispatch-selection.json`, one entry per agent under its host (`claude` or `pi`), not in the legacy executor's `.factory/models.json`:

```json
{
  "schemaVersion": 1,
  "agents": {
    "claude": {
      "isswf:isswf-worker": { "model": "sonnet", "effort": "medium" }
    },
    "pi": {
      "isswf-worker": { "model": "openai/gpt-6-luna", "effort": "high" },
      "isswf-reviewer": { "model": "openai/gpt-6.1-sol", "effort": "medium" }
    }
  }
}
```

This is a configuration example, not a universal default, availability claim or cost grant. Verify the selected host's current mapping before launch. Existing `routes` entries are read without error and ignored with a note; `pi-launch` is not a route. Follow [.agents/hosts/pi.md](../.agents/hosts/pi.md) and [.agents/hosts/claude-code.md](../.agents/hosts/claude-code.md) for the single-route dispatch contract.

For an explicitly authorised trusted checkout, Claude's session-only plugin loading command is:

```sh
claude --plugin-dir /absolute/path/to/trusted/isswf-checkout
```

The coordinator entry is `/isswf:isswf-coordinator`. Follow [.agents/hosts/claude-code.md](../.agents/hosts/claude-code.md) for model choices, child context and dispatch. Pi provider IDs do not configure Claude. There is no factory pin/receipt or compiled executable prerequisite for a new host-native task; `isswf dispatch` uses the pinned acpx installation.

## Host boundaries

The coordinator supplies the objective, scope, working directory, shared resources, model/effort, finite budget, relevant checks and exact review candidate. Small tasks do not need committed job JSON. Parallel writers need exclusive workspaces; unknown execution blocks a replacement writer. Independent review, when required, stays separate from implementation. Do not enable nested agents, missions, schedules or correction loops merely because a host tool offers them.

Native host sessions and tool restrictions are not OS filesystem/network containment or durable crash recovery. Bash is not a sandbox, and a Pi profile's tool list is not an OS sandbox. Missing models or capabilities are reported, never silently replaced. A response is not a passing check, acceptance, publication or merge.

The legacy executor is no longer shipped. Existing legacy runtime jobs retain their original pins, grants and claims, and are reconciled with their original pinned runtime before the project migrates under the [installation](installation.md) contract. The host-native path does not migrate or complete them. Never erase an inconclusive verdict or use a new host to bypass an unresolved old writer.

## Verify the integration

`node tests/host-portability.mjs .` is a static contract check, not proof of live delegation. Offline tests and synthetic provider fixtures can check role discovery, model/effort, tools, guard refusals and results without consuming real model calls. Live delegation is verified only through authorized `isswf dispatch` probes on the exact candidate; an installed package trial or a static check does not establish live delegation on all platforms.

The acceptance target includes Windows/Pi, Linux/Pi, Windows/Claude Code and Linux/Claude Code. Report each observed combination and limitation separately. A live test needs its own current authorization; earlier demonstrations, configured CI and consumed grants are not current execution evidence.
