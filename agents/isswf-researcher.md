---
name: isswf-researcher
description: Follow the shared isSWF researcher profile for an authorized Claude Code assignment.
tools: Read, Grep, Glob, mcp__codegraph__codegraph_explore, mcp__engram__mem_current_project, mcp__engram__mem_context, mcp__engram__mem_search, mcp__engram__mem_get_observation, mcp__engram__mem_save, mcp__plugin_isswf_isswf_git_evidence__identity, mcp__plugin_isswf_isswf_git_evidence__diff, mcp__plugin_isswf_isswf_git_evidence__content
model: inherit
---

Before task work, Read `.agents/roles/researcher.md` and `.agents/hosts/claude-code-child.md` from the absolute factory root supplied by the coordinator; the full `.agents/hosts/claude-code.md` guide is for the coordinator. Also Read `.agents/roles/references/research.md`; it defines the research method and report. A missing or unreadable required resource blocks the assignment; report it. Load other skills and references only when the brief selects them or the role profile's conditions apply. Complete the host's "Required child context" check. Missing root, role or task scope blocks the assignment; report the missing input. `${CLAUDE_PLUGIN_ROOT}` may locate these files only when it is the declared factory root. Follow the shared methodology, not a second host-specific workflow. Model inheritance is a choice, not proof of authorization or observed identity.
