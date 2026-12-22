# `/doctor prompt-audit` of 2026-12-22

Input of J001 and J003. The operator ran the audit on this checkout at `7003ea9e`, with `claude-opus-5-6` as the target model. It read the files and Git history and ran no project code, so no effect of a change was measured. This record keeps only the findings about this repository; findings about personal configuration were handled outside it. The coordinator skill was read except for its last part, and the other isSWF skills were only searched for retired delegation routes.

| ID | Location | Finding | Confidence | Job |
| --- | --- | --- | --- | --- |
| E1 | `AGENTS.md:16` | Lists `agents/`, which does not exist since I0103 J007 (`0ce34231`). `docs/en/development.md:14`, `docs/en/architecture.md:13` and their Spanish mirrors say the same. | High | J003 |
| E2 | `.claude/skills/project-release/SKILL.md:20` | Names `tests/host-prerequisites.mjs`, removed in the same commit. | High | J003 |
| E3 | `.claude/skills/project-release/references/procedure.md:16` | "once merged, the J002-J004 tests" names no initiative. The text comes from I0103 J005 (`0ad5e8ba`). | Medium | J003 |
| P1 | `.agents/roles/worker.md:3` | "Pi uses its approved subagent extension; Claude Code uses native agents" contradicts the `isswf dispatch` route of the coordinator skill. | High | J003 |
| P2 | `.agents/roles/worker.md:62`, `.agents/roles/reviewer.md:20`, `skills/isswf-coordinator/SKILL.md:6` | Remains of retired routes: "`pi-subagents` output", "unbound Agent-tool review", "native delegation". | Medium | J003 |
| F2 | `AGENTS.md:58` | "If native dispatch is unavailable ... do not substitute ... another dispatcher" is ambiguous, because `isswf dispatch` is the required route. It is a prohibition: clarify it, do not weaken it. | Medium | J001 |
| P3 | `.agents/roles/worker.md:60` | The Return section is one paragraph of about 2,200 characters of accumulated rules, several of them already defined by the attempt template. | Medium | J001 |
