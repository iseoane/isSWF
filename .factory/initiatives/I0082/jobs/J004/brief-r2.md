# Job brief J004 / r2

## Identity and authorization

- Source: I0082 plan, J004. Operator 2026-12-05 approved the initiative order ("Adelante") that includes I0082; starting an initiative grants all its jobs. r2 replaces the r1 placeholder with a concrete design (coordinator, 2026-12-06).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: M. Correction budget: 2 cycles.
- Risk: LOW. A read-only report over existing records; it writes nothing.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

A cumulative ledger and per-job measures feed the retrospective with repetition data. Friction entries arrive with I0081 J002; until then the ledger counts misses only (plan Blocker line).

## Design

- New subcommand in the existing CLI: `tools/isswf-misses.mjs ledger --project <abs> [--initiative <ID>]...`. Logic in `tools/isswf-misses-core.mjs` (or a new `tools/isswf-ledger-core.mjs` if the core grows past one responsibility), reading files through an injected reader so tests need no real repository.
- Ledger: across every initiative in the state directory (or only the named ones), count miss blocks by `Kind` from `<state>/initiatives/<ID>/misses.md`, `ci-misses.md` and the miss blocks inside job attempt and review records (`- Kind: <kind>` lines in a miss block). Each kind lists its sources as `<path>` (initiative, job, record). Unknown kinds are counted under their literal name, not dropped.
- Per-job measures, from records only:
  - correction rounds: number of review records `V*.md` whose aggregate verdict (use `aggregateVerdictOf` from `tools/isswf-record-check-core.mjs`) is `fail`;
  - size: the `Size:` line of the job's latest brief and of the plan entry, when present; actual: number of attempts and reviews;
  - check times: the wall-clock durations reported in attempt records' "Checks run" lines (pattern `<check>: <n> s` or `→ <n> s`), listed as found, never estimated;
  - uninspected review parts: the text of the latest review's "Unreviewed areas and evidence limits" line, when not `None`.
  A value the records do not hold is `null`, not zero.
- Output: one JSON object `{ ok, ledger: [{ kind, count, sources }], jobs: [{ initiative, job, size, attempts, reviews, failedReviews, checkTimes, uninspected }] }` on stdout. It writes nothing.
- `.agents/roles/references/retrospective.md`, "Find useful changes": one sentence that a proposal cites the ledger count (`isswf-misses ledger`) that justifies it; a single occurrence alone does not justify a general rule (consistent with the existing paragraph).
- `.factory/templates/retrospective.md` "Improvement proposals": the evidence column mentions the ledger count. Keep the edit to that cell text.
- `docs/en/operations.md` and `docs/es/operations.md`: extend the `isswf-misses` section with the `ledger` subcommand.

## Scope

- In: the tool files above; `tests/isswf-misses.mjs` (or a new `tests/isswf-ledger.mjs` registered like the others) with cases: counts by kind across two initiatives with sources, an unknown kind kept, a job with two failed reviews, a missing size giving `null`, check times parsed, an uninspected line; registration in `tools/check-quality.mjs` and a measured budget in `tooling/quality/test-budgets.json`; `knip.json` if a new file needs it; `.factory/verification.json` rows and derivedFrom hashes; the reference, template and both guides as above.
- Out: J002's effect-check loop; friction capture (I0081); any write to records; hooks or CI runs.

## Methodology considered

- TDD: selected (RED test commit failing on an assertion before GREEN).
- isswf-writing: selected for docs and the reference line.
- Design principles: selected (new read-only contract); keep to the design.

## Checks

- `node tests/isswf-misses.mjs .` (and the new test file if any)
- `node tooling/quality/check-docs.mjs`, `git diff --check`
- `node tools/check-quality.mjs` (ESLint and Knip run when `tooling/quality/node_modules` exists; do not install)
- `node tools/isswf-verify.mjs --project <checkout> --tier job` on the clean tree
