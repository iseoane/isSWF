# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-12-06.
- Authorization: plan only. Dispatch needs the operator's start; risk LOW.
- Target base: f4fd86e78d65056b5da26f8301d5918c9f9ca4f9.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: what the J001 acceptance names.
- Out: other jobs' scope; policy changes not named in the acceptance.

## Methodology considered

- isswf-tdd: selected for tool behavior changes.
- isswf-writing: selected when the job changes guides.

## Checks

- Focused tests for changed tools, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
