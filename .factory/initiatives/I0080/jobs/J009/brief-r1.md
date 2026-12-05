# Job brief J009 / r1

## Identity and authorization

- Source: I0080 plan, J009. Coordinator 2026-12-06, within the I0080 start grant: bring J008 (PR #494, merged to main) into initiative/I0080 so the initiative PR #493 runs the fixed coverage check.
- Authorization:
  - The coordinator merges origin/main into initiative/I0080 and resolves the conflicts, then integrates through PR #493 after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: initiative/I0080 at 998eec959265ac3208b2e235e1a604df1dbd9fbc.
- Correction budget: 1 cycle.
- Risk: LOW. The change reapplies an already-reviewed change onto a refactored file.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

The merge of origin/main into initiative/I0080 keeps the initiative-side refactor of `tools/isswf-handoff-coverage-core.mjs` and applies J008's behavior unchanged, and `tooling/quality/test-budgets.json` keeps each side's measured budgets.

## Scope

- In: the conflict resolution of the merge commit in `tools/isswf-handoff-coverage-core.mjs` and `tooling/quality/test-budgets.json`.
- Out: every path that arrives unchanged from main (reviewed there).

## Pending decisions

- None.

## Methodology considered

- TDD: not selected; the behavior and its tests come from J008.

## Checks

- `node tests/isswf-handoff-coverage*.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/isswf-record-check.mjs .`
- `node tools/check-quality.mjs`
