# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-11-28 asking to prepare an initiative for the scope I0038/J003 deferred.
- Authorization: preparation only. A researcher dispatch needs an explicit operator start.
- Profile: researcher (read-only). Target base: 2ea55338ea8bed2ea479d14351d206afc023297c.

## Objective

Re-ground, against current host versions, where isSWF versions accumulate, whether the host prunes them and what isSWF may safely delete.

## Questions

1. Claude Code: does `claude plugin update` or the cache aging remove old versions under `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>`; when; and how to tell which version a live session uses.
2. Pi: does update keep any previous copy; is there anything to clean.
3. Legacy store `~/.local/share/isswf` (`ISSWF_STORE`): which projects still pin it and how a deletion would be serialized.
4. Windows and Linux differences for each.

## Inputs

- I0038 plan, J001 and J003 records (`.factory/initiatives/I0038/`); `docs/installation.md` around line 173; `.agents/skills/isswf-setup/SKILL.md`; host guides.
- Coordinator observation 2026-11-28: Claude cache holds 1.9.3, 1.9.4, 1.9.5, 1.9.9, 1.9.10 on Windows.

## Quality inventory

Lint (ESLint), tests (`tests/*.mjs`), dead code (Knip) and docs checks exist through `node tools/check-quality.mjs` and CI; no build step; no clone detector, not forced. Not affected by a read-only job.

## Methodology considered

- researcher: selected (host-manager facts beyond the code).
- verification-principles: selected; each claim cites code, docs or a listing, unverified marked.
- security: selected for J003 later; here only to flag unsafe deletion targets.
- design-principles, TDD, e2e: not selected; no contract or code in this job.

## Exclusions

No file changes outside the attempt record; no install, update, removal, wrapper invocations (see I0038/J003 A002 mise incident) or provider calls.

## Return

Per question: answer, evidence, confidence, OS status; then the delete/delegate/unsupported recommendation.
