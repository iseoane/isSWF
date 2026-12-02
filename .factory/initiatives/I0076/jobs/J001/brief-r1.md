# Job brief J001 / r1

## Identity and authorization

- Source: issue #469; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW-MEDIUM.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `isswf-director` skill and launch prompt building: when a previous run ended with questions, the follow-up prompt carries quoted question/answer pairs; helper in the director tool if needed; tests; en/es docs.
- Out: Session resume (J002), grants and capacity logic.

## Checks

- Focused director tests with a run whose result holds questions.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
