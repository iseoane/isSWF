# Job brief J001 / r1

## Identity and authorization

- Source: I0086 plan, J001; proposal P3 of .factory/retrospectives/2026-12-06-session-close.md. Operator 2026-12-06 accepted all proposals ("acepto todos") and the plan ("me parece bien tu propuesta"); starting the initiative grants its jobs.
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: S (sizing docs plus two small parsers with tests). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

XS is an official job size smaller than S. Guides and glossaries define it, the ledger reads it, and the record check rejects a size outside XS/S/M/L.

## Design

- `.agents/roles/references/planning.md` "Size units by verification cost" and `.agents/skills/isswf-coordinator/references/planning.md`: sizes are XS, S, M or L; XS is a change whose verification is a single focused check with no design judgment (typo-class docs or a one-line fix). XS and S dispatch as they are.
- `docs/en/reference.md`, `docs/es/reference.md` (sizing paragraph and Planner row), `GLOSSARY.md`/`GLOSSARY.es.md` if a size entry exists, `.factory/templates/job-brief.md` line "Size (XS/S/M/L)".
- `tools/isswf-ledger-core.mjs`: SIZE_LINE reads XS as `XS` (not S, not null); update docs/en|es/operations.md ledger paragraph.
- `tools/isswf-record-check.mjs` (or its core): a brief or plan `Size` value whose token is not XS/S/M/L is refused with a clear code; existing records on main must still pass.

## Scope

- In: the paths above and their tests (`tests/isswf-ledger.mjs`, the record-check test).
- Out: `.agents/roles/planner.md` (reserved; J005).

## Methodology considered

- TDD for the ledger and record-check changes (RED commit, then GREEN). isswf-writing for docs.

## Checks

- Focused tests, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <checkout> --tier job`.
