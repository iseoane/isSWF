# Job brief J001 / r1

## Identity and authorization

- Source: I0092 plan proposal (J002 V004 F11); operator 2026-12-08 ("Las dos propuestas").
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW (record checker, new records only).
- Target base: `main`; checkpoint is the main commit that starts this job.
- Size: S

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-record-check-core.mjs` (`listedPaths`, `changedPathViolations`, `checkRecord` for new `A` records), `tests/isswf-record-check.mjs`. A new attempt record must carry a line whose label is exactly the template's `Changed paths:`; a line starting `Changed paths` with any other label, or no such line, is a violation whose message names the template label. Update the record-check description in the current docs (en and es) only if it lists the checks.
- Out: rewriting existing records; changing the template; other record fields.

## Checks

- TDD: failing tests first for the variant label and the missing field. `node tests/isswf-record-check.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
