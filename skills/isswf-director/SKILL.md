---
name: isswf-director
description: Show the operator every isSWF project on this machine with its initiatives, the next eligible job and what awaits the operator, from one read-only command, or hand one task the operator grants to a project's coordinator. Use when the operator asks what is open across projects, which project needs a decision, or to start or message a task in another project.
---

Read `${CLAUDE_PLUGIN_ROOT}/.agents/skills/isswf-director/SKILL.md` and follow its steps. This utility shows the view read-only and grants no authority. Only when the operator states a task and its grant does it hand that one task to the named project's coordinator through `isswf-director launch` or resume a finished run through `isswf-director continue`. When the operator wants to say something to a run that is still working, it passes the operator's exact message through `isswf-director message`, which needs no new grant. It never works in a project itself.
