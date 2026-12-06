# Job brief J002 / r2

## Identity and authorization

- Source: I0081 plan, J002 (operator 2026-12-03 "la 1,2,3 pásalo a iniciativas"); r2 replaces r1 with a concrete design.
- Authorization: operator 2026-12-06 start of I0081 (initiative-branch flow) grants this job and its merge into initiative/I0081 after a passing review and a job-tier stamp.
- Target base: initiative/I0081 at 09d91def608b84a054a7b488e471271059801e3c.
- Size: S (one optional record field in two templates, its parse in the ledger core, docs en/es, focused tests). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

An agent records a friction when it happens, in its own attempt or review record, and `isswf-misses ledger` lists those frictions per initiative so the retrospective reads them from one command.

## Design

- Templates `.factory/templates/attempt.md` and `.factory/templates/review.md` gain an optional `## Frictions` section near the end: one block per friction with `- What cost effort:`, `- Evidence:`, `- Suggested fix:`; an empty section or `None.` is valid. Researcher reports use the attempt template, so they are covered.
- `tools/isswf-ledger-core.mjs` (`buildLedger`) also returns `frictions: [{ initiative, job, record, what, evidence, fix }]` from the A*/V* records of the selected initiatives; a block counts only when `What cost effort` is filled. `isswf-misses ledger --initiative <ID>` then lists them; no new command.
- The record check must keep accepting records written before the section existed and records that omit it.
- Document the field in `docs/en/operations.md` (ledger paragraph) and its Spanish mirror, and in `docs/durable-work.md` only if it lists record sections.

## Scope

- In: the two templates, the ledger core and CLI output, the record check only if it rejects the new section, tests (`tests/isswf-misses.mjs` or the ledger test), docs en/es.
- Out: J001/J003 scope; retrospective procedure wording; any guard or authorization rule.

## Methodology

- isswf-tdd selected: RED test for the ledger friction parse first.
- isswf-writing for the docs paragraphs.

## Checks

- Focused tests for the changed tools, `node tests/isswf-record-check.mjs .` if the record check changes, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
