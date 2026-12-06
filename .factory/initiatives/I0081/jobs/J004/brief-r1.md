# Job brief J004 / r1

## Identity and authorization

- Source: operator chat 2026-12-06 ("Ok a las correcciones en 81"), I0086 J005 V002 findings S1-S3.
- Authorization: granted by the I0081 initiative start; risk LOW. Size XS: three wording lines and one regeneration.
- Target base: initiative/I0081 at 12bb344e6d2e3236e5135b4c7a8c55d53cc439b2.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `docs/diagrams/flow.json` (and the regenerated `docs/en|es/workflow.html`), `.agents/roles/references/retrospective.md:35`, `.factory/templates/retrospective.md:8`.
- Out: anything else.

## Methodology considered

- isswf-writing: selected; coordinator writes the change (trivial-fix rule).

## Checks

- `node tooling/maintenance/workflow-flow.mjs --check`, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
