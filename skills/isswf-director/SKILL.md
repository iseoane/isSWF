---
name: isswf-director
description: Show the operator every isSWF project on this machine with its initiatives, the next eligible job and what awaits the operator, from one read-only command, or hand one task the operator grants to a project's coordinator. Use when the operator asks what is open across projects, which project needs a decision, or to start or message a task in another project.
---

Read `${CLAUDE_PLUGIN_ROOT}/.agents/skills/isswf-director/SKILL.md` and follow its steps. The view is read-only and grants no authority. Only when the operator states a task and its grant does it hand it over, with `isswf-director launch` or `continue`; `message` passes the operator's exact words to a live run and needs no new grant.
