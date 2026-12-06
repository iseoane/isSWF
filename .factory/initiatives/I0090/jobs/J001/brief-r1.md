# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-12-06 ("Ok crea la iniciativa"), retrospective proposal P1 default flow.
- Authorization: plan only. Dispatch needs the operator's start; risk LOW.
- Target base: 4c37b527d0816c44642037389f9d849bd8874743.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: what the J001 acceptance names.
- Out: other jobs' scope; operator-reserved files (REVIEW.md, feature-delivery.md, `.agents/roles/*.md`).

## Methodology considered

- isswf-tdd selected for the default resolution.
- isswf-writing: selected for en/es guides.

## Checks

- Focused tests of the changed tools, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
