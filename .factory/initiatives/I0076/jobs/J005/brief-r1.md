# Job brief J005 / r1

## Identity and authorization

- Source: issue #470; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW-MEDIUM.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: Director pane (Claude Code mod and Pi widget), off by default, opened with the director or `/isswf-director-pane`: one section per inventoried project from `portfolio` data, stale projects flagged.
- Out: Runs section (J006).

## Checks

- Focused pane tests; render from fixture portfolio data on both hosts.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
