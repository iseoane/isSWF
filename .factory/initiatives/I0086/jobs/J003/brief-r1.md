# Job brief J003 / r1

## Identity and authorization

- Source: I0086 plan, J003; proposal P2 of .factory/retrospectives/2026-12-06-session-close.md. Operator 2026-12-06 accepted all proposals ("acepto todos") and the plan ("me parece bien tu propuesta"); starting the initiative grants its jobs.
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: S (one tier rule with a test). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

The job verification tier runs the spawn-budget check when a test file or `tooling/quality/test-budgets.json` changes, so budget overruns fail locally, not first in CI.

## Design

- `tools/isswf-verify.mjs` job tier (and `.factory/verification.json` if tiers are declared there): when the changed paths include `tests/**` or the budgets file, run the budget check that `tools/check-quality.mjs` runs, limited to the changed tests if the existing code allows; otherwise the full budget check.
- Update the development guide (docs/en|es/development.md) where job-tier checks are listed.

## Scope

- In: verify tool, verification.json, their tests, the development guides.
- Out: changing budget values.

## Methodology considered

- TDD: RED test showing a changed test file selects the budget check; negative control for a docs-only change.

## Checks

- Focused tests, check-docs, `git diff --check`, job-tier verify.
