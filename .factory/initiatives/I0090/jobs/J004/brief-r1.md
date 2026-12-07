# Job brief J004 / r1

## Identity and authorization

- Source: operator chat 2026-12-07 ("No dejamos deuda técnica, se arregla"), J002 V005 findings F15, F16, F17.
- Authorization: granted by that message under the I0090 start grant; merge after a passing review and green CI. Risk MEDIUM (coverage and misses judgment).
- Target base: bfdc8b980d286e4871871a4e8a685bdd046afccb (initiative/I0090 tip).

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md). Finding detail: [V005](../J002/V005.md).

## Scope

- In: MAIN_REF and origin/main defaults in tools/isswf-handoff-coverage-core.mjs, tools/isswf-misses-core.mjs, tools/isswf-verify.mjs, tools/check-test-budgets.mjs, tools/isswf-review-launch.mjs and their callers; record-check use of correctionChains/chainingCommits; docs/en|es/operations.md:294 wording.
- Out: other jobs' scope; operator-reserved files (REVIEW.md, feature-delivery.md, `.agents/roles/*.md`); adding a remote setting (the remote stays `origin` where no remote is known).

## Methodology considered

- isswf-tdd selected: a RED test with a configured base per changed tool family.
- isswf-writing: selected for en/es guides.

## Review

- Mode: one independent review (Standards and Spec), delta reviews for corrections. Stop after two correction cycles and report.

## Checks

- Focused tests of the changed tools, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
