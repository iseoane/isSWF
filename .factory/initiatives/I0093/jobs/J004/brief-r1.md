# Job brief J004 / r1

## Identity and authorization

- Source: issue #3; operator 2026-12-08 ("3 si hazlo asi", "aceptamos como alias").
- Authorization: started when dispatched; merge into `main` by PR after a passing review and green CI; close issue #3 on merge. Risk LOW (plan parser messages and two aliases).
- Target base: `main`; checkpoint is the main commit that starts this job.
- Size: S

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-plan-core.mjs` (allowed set, aliases normalized to the canonical value, error detail naming the values), `tools/isswf-status.mjs` (report the parse error code and line), `tools/isswf-record-check-core.mjs` only if its message needs the detail, their tests; `.agents/skills/isswf-coordinator/SKILL.md` manual-plan rules and `docs/durable-work.md` (and any es mirror) listing values and aliases.
- Out: other plan fields; rewriting existing plans.

## Checks

- TDD: failing tests first. Focused tests of changed modules (plan core, status, record check), `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
