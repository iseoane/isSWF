# Job brief J002 / r1

## Identity and authorization

- Source: I0092 plan proposal (J003 V002 process deviation: hand-written report timestamps later than the review that read them); operator 2026-12-08 ("Las dos propuestas").
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW (record checker and record creator, new records only).
- Target base: `main` after J001 merges; checkpoint is that main commit.
- Size: S

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-record-check-core.mjs` and its CLI callers as needed to pass the check time (keep the core pure: the caller supplies `now`), `tools/isswf-record-new-core.mjs` / `tools/isswf-record-new.mjs` to fill the timestamp at creation in UTC ISO 8601, and their tests. A new `A` record's "Report timestamp and timezone" and a new `V` record's "Review timestamp" must parse as a date-time and be no later than now plus a tolerance (state it, e.g. 5 minutes). Keep Windows behavior identical (no locale or timezone dependence).
- Out: existing records; the plan commit guard beyond passing through the same check; derived timestamps from Git.

## Checks

- TDD: failing tests first. `node tests/isswf-record-check.mjs .`, the record-new test, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
