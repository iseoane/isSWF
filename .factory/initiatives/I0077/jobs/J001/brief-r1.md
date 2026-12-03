# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-12-03 ("ok al job de investigacion"; "la parte de la cadena sí inclúyelo en la investigación").
- Authorization: plan only. Dispatch needs the operator's start; risk LOW.
- Target base: 7bd44db82dcc5d5b572cb6fa211c49a868bf3a31.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: Read-only research over `.factory/initiatives/` records (plans, briefs, attempt and review records) of the most recent 15 initiatives, and the current coordinator skill, researcher and worker profiles. Compare with the stop-the-line staging described in the plan's Decisions.
- Out: Implementation; changing policy; sessions or transcripts outside the repository records.

## Methodology considered

- researcher: selected; the question is about recorded factory behavior.
- verification principles: declined; no defect fix is made here.

## Checks

- Every classified question cites its record path; unknowns and unrecorded questions stay explicit.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
