# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-12-06 ("1 ok, lo de oxfmt ponlo para future").
- Authorization: plan only. Dispatch needs the operator's start; starting grants the pinned oxlint install in tooling/quality; risk LOW.
- Target base: 977c01a0c9e0899fdbbea01541a0f5cbe9d8d061.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: what the J001 acceptance names.
- Out: adopting oxfmt or any formatter; knip; other jobs' scope.

## Methodology considered

- isswf-writing: selected for guides and future actions.
- isswf-tdd: not selected; the seeded-finding comparison is the evidence.

## Checks

- `node tools/check-quality.mjs` (touches packaging of quality tools), `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
