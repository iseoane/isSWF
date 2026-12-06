# Job brief J002 / r1

## Identity and authorization

- Source: I0086 plan, J002; proposal P1 of .factory/retrospectives/2026-12-06-session-close.md. Operator 2026-12-06 accepted all proposals ("acepto todos") and the plan ("me parece bien tu propuesta"); starting the initiative grants its jobs.
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: M (integration path change with Git/CI fixtures). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Job integration records CI-only misses automatically, so the ledger counts them.

## Design

- `tools/isswf-integrate.mjs` (integrate subcommand): after a successful integration, run the I0082 J001 detection (`tools/isswf-misses.mjs` detect core) for the job's PR and append any tool-detected `ci-only` block to the initiative's `ci-misses.md` or `misses.md`, as that detection already writes. A detection failure (no gh, offline) is reported as a warning and never blocks integration.
- A failed CI run on a commit later fixed in the same PR counts as ci-only only when a passing review covered the failing commit (reuse J001's rule; do not redefine it).
- Document the step in docs/en|es/operations.md where integrate is described.

## Scope

- In: integrate tool/core, its tests, the two operations guides.
- Out: changing the miss-detection rules; the ledger.

## Methodology considered

- TDD with a stubbed CI source: RED then GREEN; negative control (no failed run → no block; detection error → warning, integration ok).

## Checks

- Focused tests, check-docs, `git diff --check`, job-tier verify.
