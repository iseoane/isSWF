# Job brief J001 / r1

## Identity and authorization

- Source: retrospective `.factory/retrospectives/2026-12-07-i0076.md` P1; operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1").
- Authorization: started; merge into `initiative/I0091` after a passing review and green checks. Risk LOW (CI path classification; widening what runs is safe).
- Target base: `initiative/I0091`; checkpoint is the main commit that starts this job.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tooling/quality/docs-only.mjs` (`DOCS_ONLY`) and its test `tests/docs-only.mjs`: a change set touching generated diagram outputs (`docs/**/*.svg`, `docs/**/workflow.html`) or their sources (`docs/diagrams/**`) is not documentation-only, so the full Quality run (including `first-session` and `workflow-flow`) executes. Keep every other docs-only case unchanged. Update `docs/en/development.md` and `docs/es/development.md`, "Documentation-only pull requests".
- Out: changing which checks the full run executes; the `.github/workflows/quality.yml` structure unless the classifier change alone does not suffice.

## Checks

- `node tests/docs-only.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times. TDD: a failing test first for a `docs/es/first-session.svg`-only change set.
