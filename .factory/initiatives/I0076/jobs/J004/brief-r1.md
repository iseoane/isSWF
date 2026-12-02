# Job brief J004 / r1

## Identity and authorization

- Source: issue #471; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk MEDIUM.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: Implementation of the option the operator selects after J003, split into S/M jobs before dispatch if larger.
- Out: Options not selected.

## Checks

- Defined after J003.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
