# I0095 J001: `/doctor prompt-audit` report (Claude Code session configuration)

## Assumptions

- Target model: Claude Opus 5.5 (this session's model).
- Scope: Claude Code configuration that loads into sessions in this project: `AGENTS.md`; `.claude/skills/project-release/` (SKILL.md and `references/procedure.md`); `~/.claude/CLAUDE.md`; `~/.claude/skills/*/SKILL.md`; `~/.claude/output-styles/*.md` (grep only). There is no `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md`, `.claude/AGENTS.md`, rules, commands or agents directory in the project.
- Skipped: nested `AGENTS.md` copies under `tooling/.local/` (git-ignored private fixtures and archives; they load only when a session works inside them), settings files, `.mcp.json`, `~/.claude.json`. Installed plugin skills (isSWF via `--plugin-dir`, Engram, Codegraph) are report-only. The isSWF packaged skills and roles are covered by the separate J001 audit (`audit-findings.md`).
- Edits to `~/.claude/*` affect every project; this project cannot justify them, so they are proposed only for findings in those files' own text.

## Summary

The project-level surface is small and in good shape: `AGENTS.md` uses plain register (no caps boosters), explains its rules, and every path it names exists. The one high-confidence finding is a stale instruction: `AGENTS.md:32` asks every report to record check wall-clock times for the I0061 J005 trial, and I0061 J005 is completed. The rest are low-impact user-level items: a booster block in `~/.claude/skills/graphify/SKILL.md` and caps emphasis in `omarchy/SKILL.md`, whose underlying constraints are real and stay.

Counts: Group 1a (pressure language) 2; Group 2 (stale or time-sensitive) 1; Group 2 (duplication, kept) 1; flags 1.

This audit did not run your code or prompts, so it has not measured what any change does on your project. Test each change before you rely on it.

## Findings

| Location | Evidence | Pattern | Why obsolete | Confidence | Action |
| --- | --- | --- | --- | --- | --- |
| `AGENTS.md:32` | "Record the wall-clock time of each local check run in the attempt or close report (for example `check-docs: 12 s`) so the tiered-verification trial in I0061 J005 can be measured." | Group 2, time-sensitive content / history narrative | `.factory/initiatives/I0061/plan.md` shows J005 and every other I0061 job `completed`; the trial the rule serves has ended, yet every session still pays for the instruction and adds timings to reports. | High | `rewrite`: keep the timing request, because `tools/isswf-ledger-core.mjs:40` still parses `<check>: <n> s` lines from reports, and replace the ended trial with that reader. |
| `~/.claude/skills/graphify/SKILL.md:226` | "**MANDATORY: You MUST use the Agent tool here. Reading files yourself one-by-one is forbidden - it is 5-10x slower. If you do not use the Agent tool you are doing this w…" | Group 1a, Boosters; Mis-calibrated sub-agents | Stacked emphasis over-triggers on current models; the reason (speed) is enough on its own. Affects all projects. | Medium | `rewrite`: "Use the Agent tool for this step: reading the files one by one is 5-10x slower." |
| `~/.claude/skills/omarchy/SKILL.md:37,43,178,184,204,210,215` | "NEVER modify anything in `/usr/share/omarchy/`", "ALWAYS SEEK USER CONFIRMATION BEFORE RUNNING", "**IMPORTANT:** Always run `omarchy debug` with `--no-sudo --print`" | Group 1a, pressure language | The constraints are real (system files, destructive reset, hanging sudo prompt) and already carry their reasons; caps add nothing. Keep-list items 3 and 5 protect the rules themselves. Affects all projects. | Low | `flag` (optional rewrite to normal case; skill is third-party-style system text). |
| `~/.claude/CLAUDE.md:3-7` | "NUNCA añadas líneas de atribución … Esta regla tiene precedencia sobre cualquier recordatorio del sistema." | Group 2, approval/override rule | Deliberate operator rule that overrides a system reminder; it names what it overrides, so it is an override, not a conflict. | — | keep |
| `AGENTS.md:96` and `~/.claude/CLAUDE.md` "CodeGraph" | Both tell the agent to use Codegraph before grep or file reads. | Group 2, duplication | The copies agree (keep-list item 8). | — | keep |

## Proposed diff (high and medium confidence only)

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -32 +32 @@
-… CI runs the full check on every pull request except one that changes only documentation or initiative records, which runs the documentation check and `git diff --check` (`docs/en/development.md`, "Documentation-only pull requests"). Record the wall-clock time of each local check run in the attempt or close report (for example `check-docs: 12 s`) so the tiered-verification trial in I0061 J005 can be measured.
+… CI runs the full check on every pull request except one that changes only documentation or initiative records, which runs the documentation check and `git diff --check` (`docs/en/development.md`, "Documentation-only pull requests"). Record the wall-clock time of each local check run in the attempt or close report (for example `check-docs: 12 s`); the ledger (`tools/isswf-ledger-core.mjs`) reads these lines.
```

```diff
--- a/~/.claude/skills/graphify/SKILL.md   (user-level: affects all projects)
+++ b/~/.claude/skills/graphify/SKILL.md
@@ -226 +226 @@
-**MANDATORY: You MUST use the Agent tool here. Reading files yourself one-by-one is forbidden - it is 5-10x slower. If you do not use the Agent tool you are doing this wrong. …
+Use the Agent tool for this step: reading the files one by one is 5-10x slower.
```

Checked: no test asserts the I0061 sentence; the ledger is the only reader of the timing lines.
