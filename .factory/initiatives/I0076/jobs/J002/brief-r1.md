# Job brief J002 / r1

## Identity and authorization

- Source: issue #469; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk MEDIUM.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `isswf-director` continuation of a recorded run's child session (`claude --resume <session_id>` where the host supports it), keeping inventory, capacity lock and a new recorded grant per continuation; Pi equivalent or explicit limit; tests; en/es docs.
- Out: Interactive mode (I0076 J004).

## Checks

- Focused director tests including refused continuation without grant and with a missing session; Windows and Linux.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
