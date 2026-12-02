# Job brief J006 / r1

## Identity and authorization

- Source: issue #470; operator chat 2026-12-02 ("ok crea el plan para todas las issues").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW-MEDIUM.
- Target base: 231942cb4ffd6e474350303895811a6c395dfd01.

## Objective

See the J006 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: Runs section of the director pane: runId, project, host, times, state, 'waiting for operator' marker when a finished result holds questions, last-activity line from stream.jsonl, refresh on run state change.
- Out: Live relay (J004).

## Checks

- Focused pane tests with running, finished-with-questions and failed fixture runs.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
