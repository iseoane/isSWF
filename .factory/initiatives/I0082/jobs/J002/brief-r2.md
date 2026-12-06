# Job brief J002 / r2

## Identity and authorization

- Source: I0082 plan, J002. Operator 2026-12-05 approved the initiative order ("Adelante") that includes I0082; starting an initiative grants all its jobs. r2 replaces the r1 placeholder with a concrete design (coordinator, 2026-12-06).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md, release-procedure or `.agents/roles/*.md` change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: S. Correction budget: 2 cycles.
- Risk: LOW. Methodology text and a record template; no executable code.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Each accepted retrospective proposal keeps the check that shows whether it helped, and the next retrospective reruns it.

## Design

- `.factory/templates/retrospective.md`:
  - "Improvement proposals" table: rename the `Verification` column to `Effect check`, described as the exact command, record query or observation that shows whether the change helped, and the result that would count as helped.
  - Add an `Operator decision` column (`accepted <date>`, `declined <date>` or `pending`).
  - Add a new section "Open effect checks" after "Misses": one block per accepted proposal from an earlier retrospective whose check is still open, with the fields `Proposal and source retrospective`, `Effect check`, `Result now (with evidence)`, `Status: open, helped, or reopened`, and the rule that `reopened` applies when the same miss kind or friction recurs after the change.
- `.agents/roles/references/retrospective.md`, "Find useful changes": say that each proposal names its effect check, and that the next retrospective reads the previous retrospective records of the same state directory, reruns every accepted proposal whose status is open, records the result in "Open effect checks", and proposes reopening the change when a miss of the same kind (the "Misses" kinds) recurs after it. A check that cannot be rerun stays open with the reason.
- `docs/en/operations.md` and `docs/es/operations.md`: one short paragraph where the guides describe retrospectives (or next to the J001 `isswf-misses` section) describing the effect-check loop in user terms. Keep both languages equivalent.

## Scope

- In: the three paths above plus `docs/es/operations.md`; `GLOSSARY.md` and `GLOSSARY.es.md` only if you introduce "effect check" as a term (add it there if used in more than one file).
- Out: any tool code; J004 (ledger) scope; `.agents/roles/retrospective.md`; automatic runs.

## Methodology considered

- isswf-writing: selected (load it before editing).
- TDD: not selected (no executable behavior).

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`
- `node tools/isswf-verify.mjs --project <checkout> --tier job` on the clean tree
