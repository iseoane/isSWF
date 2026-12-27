# OpenCode child context

What a dispatched OpenCode child reads: what the coordinator supplies, what the child returns first, and the tools an OpenCode reviewer has. The coordinator's side is `isswf dispatch --agent opencode` (`docs/en/dispatch.md`, "Dispatching roles with isswf dispatch").

## Required child context

The coordinator supplies, in the task file, the same context a Claude child receives (see [Claude Code child context](claude-code-child.md#required-child-context)): the trusted absolute factory root and shared role path, each selected skill and required reference as an absolute path, the objective, scope, checks and budget, and an explicit absolute working directory and baseline. Read the supplied paths yourself with the `read` tool.

- **Acknowledge.** Before task work, acknowledge your working directory, scope and shared role. A missing root, role or task scope blocks the assignment; return the missing input.
- **Report consumption.** Report each selected skill and required reference you actually read in full and name any missing or unreadable one. Consumption stays self-reported unless the coordinator checks a trace.
- **Refusals.** When a tool call is denied, stop that action and report the exact diagnostic. Do not retry it through another tool or alter the configuration.

## Tools of a read-only role

An OpenCode reviewer, researcher or planner runs with OpenCode permissions that deny edits, the shell, web fetches and subagents, with every approval request refused, and that deny directories outside the project except the factory root's `.agents/` and `.factory/templates/` and, for a reviewer, the directories of the handoff's own files; the guard hook then narrows each `read`, `glob` and `grep` by path to the checkout, those two factory directories and, for a `read`, exactly the handoff's files, so another file in the handoff directory and the rest of the factory root are refused. Its tools are:

- `read`, `glob`, `grep` and `skill`;
- when the dispatch bound the review pair, the MCP server `isswf_git_evidence` with exactly `identity`, `diff`, `content` and `search`, which OpenCode names `isswf_git_evidence_identity`, `isswf_git_evidence_diff`, `isswf_git_evidence_content` and `isswf_git_evidence_search` and offers as direct tools, not through Code Mode.

Every other tool is denied, the shell, `write`, `edit`, `patch`, Code Mode's `execute`, `subagent`, `websearch`, `question` and any other MCP tool included. A review whose pair is over the evidence limits is dispatched unbound: it has no evidence server and reads the handoff's diff file with `read`, which the launch allows.

## Bound review evidence

Read the shared [bound review evidence](bound-review-evidence.md) reference in full before checking a bound OpenCode review: it holds the binding namespaces, content path, range and search rules, the verifier and the candidate-bound checks. Call `isswf_git_evidence_diff` and check the returned bound identities, `patchBytes` and `patchSha256` against the handoff; call `isswf_git_evidence_content` for a repository-relative path and base or candidate slot when exact file evidence is required, and `isswf_git_evidence_search` to find that path. The four tools accept the arguments that reference defines; `identity` and `diff` take none.
