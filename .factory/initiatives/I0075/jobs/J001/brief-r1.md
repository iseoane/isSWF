# Job brief J001 / r1

## Identity and authorization

- Source: issue #472; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `.agents/roles/references/planning.md` (Size units by verification cost), `.agents/skills/isswf-coordinator/SKILL.md` (Size and split jobs), `.agents/roles/planner.md` sizing wording, stale-statement entry for the old sentence; Spanish mirrors where they exist.
- Out: Tools, tests, existing plans.

## Checks

- Focused grep for the removed 'record why it cannot be split' wording; stale-statement check if one exists.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
