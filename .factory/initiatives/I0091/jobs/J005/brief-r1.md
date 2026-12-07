# Job brief J005 / r1

## Identity and authorization

- Source: retrospective `.factory/retrospectives/2026-12-07-i0076.md` and the I0076 plan proposal on hyphenated finding IDs; operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1").
- Authorization: started; merge into `initiative/I0091` after a passing review and green checks. Risk LOW (record check value format).
- Target base: `initiative/I0091`; checkpoint is the main commit that starts this job.

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-record-check-core.mjs` `RESOLUTION_ENTRY` (line 120) accepts only `[A-Z]+\d+`; accept a hyphenated ID such as `R3-1` too, and any other place that parses the same finding IDs from resolutions (search for consumers of the resolution entries). Update the template or guide text that states the format, if any.
- Out: other record fields.

## Checks

- `node tests/isswf-record-check.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times. TDD: a failing test for `R3-1 fixed: <reason>`.
