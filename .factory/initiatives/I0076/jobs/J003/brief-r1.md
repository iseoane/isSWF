# Job brief J003 / r1

## Identity and authorization

- Source: issue #471; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: Read-only research: compare an interactive launch in a new terminal against a question relay over stream-json input for Claude Code and Pi, on Windows and Linux; report feasibility, guard impact and a recommendation.
- Out: Implementation.

## Checks

- Report cites observed host behavior and versions; unknowns stay explicit.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
