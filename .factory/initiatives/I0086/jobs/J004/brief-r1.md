# Job brief J004 / r1

## Identity and authorization

- Source: I0086 plan, J004; proposal P4 of .factory/retrospectives/2026-12-06-session-close.md. Operator 2026-12-06 accepted all proposals ("acepto todos") and the plan ("me parece bien tu propuesta"); starting the initiative grants its jobs.
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: S (argument handling in one tool with tests). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Review preparation needs fewer exact SHAs from the coordinator: short SHAs are expanded and a delta review's base defaults to the previous review's candidate.

## Design

- `tools/isswf-review-prepare.mjs` and its core: resolve `--candidate`, `--base` and `--checkpoint` with `git rev-parse --verify <x>^{commit}` to full SHAs; an unknown or ambiguous value is still refused with the current codes.
- When `--base` is omitted and the job has an earlier review record, use that record's candidate as base and print which record it came from; when there is none, keep requiring `--base`.
- Update the review-dispatch docs (docs/en|es) that show the command.

## Scope

- In: review-prepare tool/core, its tests, the guides that show it.
- Out: record-check rules.

## Methodology considered

- TDD: RED for short-SHA expansion and base default; negative control for ambiguous prefix.

## Checks

- Focused tests, check-docs, `git diff --check`, job-tier verify.
