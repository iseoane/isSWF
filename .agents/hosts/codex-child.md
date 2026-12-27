# Codex child context

What a dispatched Codex child reads: what the coordinator supplies, what the child returns first, and the tools a Codex reviewer has. The coordinator's side is `isswf dispatch --agent codex` (`docs/en/dispatch.md`, "Dispatching roles with isswf dispatch").

## Required child context

The coordinator supplies, in the task file, the same context a Claude child receives (see [Claude Code child context](claude-code-child.md#required-child-context)): the trusted absolute factory root and shared role path, each selected skill and required reference as an absolute path, the objective, scope, checks and budget, and an explicit absolute working directory and baseline. Read the supplied paths yourself: a Codex child has no Skill tool.

- **Acknowledge.** Before task work, acknowledge your working directory, scope and shared role. A missing root, role or task scope blocks the assignment; return the missing input.
- **Report consumption.** Report each selected skill and required reference you actually read in full and name any missing or unreadable one. Consumption stays self-reported unless the coordinator checks a trace.
- **Refusals.** When a tool call is denied, stop that action and report the exact diagnostic. Do not retry it through another tool or alter the configuration.

## Tools of a read-only role

A Codex reviewer, researcher or planner runs under Codex's `read-only` sandbox with every approval request refused. Its tools are:

- the shell (`Bash`), under that sandbox: a write fails on the read-only file system, and the command guard refuses the commands it names;
- when the dispatch bound the review pair, the MCP server `isswf_git_evidence` with exactly `identity`, `diff`, `content` and `search` (called by Codex as `mcp__isswf_git_evidence__identity`, `__diff`, `__content` and `__search`).

Every other tool is denied, `apply_patch` and any other MCP tool included. A review whose pair is over the evidence limits is dispatched unbound: it has no evidence server and reads the handoff's diff file with the shell.

## Bound review evidence

Read the shared [bound review evidence](bound-review-evidence.md) reference in full before checking a bound Codex review: it holds the binding namespaces, content path, range and search rules, the verifier and the candidate-bound checks. Call `diff` and check the returned bound identities, `patchBytes` and `patchSha256` against the handoff; call `content` for a repository-relative path and base or candidate slot when exact file evidence is required, and `search` to find that path. The four tools accept the arguments that reference defines; `identity` and `diff` take none.
