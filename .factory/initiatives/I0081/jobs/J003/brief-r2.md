# Job brief J003 / r2

## Identity and authorization

- Source: I0081 plan, J003; operator 2026-12-06 decisions: threshold "0 misses in the last 10 integrated jobs, with at least one rollback exercised", the check only reports, and it states which miss kinds were actually measured and does not report "holds" until revert and uncovered-commit were detected over those jobs.
- Authorization: operator 2026-12-06 start of I0081 (initiative-branch flow) grants this job and its merge into initiative/I0081 after a passing review and a job-tier stamp.
- Target base: initiative/I0081 at 957d43514e6e4203ebc1b6415f18ce088d1c73b4.
- Size: S (one per-project criterion record, one report subcommand over existing ledger and detection, docs en/es, focused tests). Correction budget: 2 cycles.
- Risk: LOW: report only; it grants nothing and changes no guard, check or authorization rule.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

A project records its delegated-acceptance criterion, and one read-only command reports whether it currently holds, with the evidence behind the answer.

## Design

- Criterion record: a small JSON in the state directory, `<state>/delegated-acceptance.json`, with `window` (jobs, default 10), `maxMisses` (default 0) and `rollbackExercised` (evidence string or null). Write a default file only through the command's explicit `init`; absent file means defaults and `rollbackExercised: null`.
- Command: `tools/isswf-misses.mjs acceptance --project <abs>` prints `{ ok, holds, window, jobs: [...], misses: {kind: count}, measuredKinds: [...], unmeasuredKinds: [...], rollbackExercised, reasons: [...] }`.
  - The window is the last `window` completed jobs in plan order across initiatives (use the existing plan parser).
  - Misses come from the ledger's recorded blocks for those jobs plus a fresh `detectMisses` run with kinds revert and uncovered-commit over those jobs' initiatives (no `gh`; ci-only comes from records).
  - `holds` is true only when misses <= maxMisses, revert and uncovered-commit are in `measuredKinds`, and `rollbackExercised` is non-null; every false gives a named reason.
  - It writes nothing except under `init`.
- Exclusion: the docs state that changes to the factory's guards, checks or authorization rules always go to the operator whatever the report says.
- Document it in `docs/en/operations.md` next to the ledger paragraph and its Spanish mirror.

## Scope

- In: `tools/isswf-misses.mjs` and a core module for the report, tests, docs en/es.
- Out: any guard, dispatch or merge behavior; J001.

## Methodology

- isswf-tdd selected: RED test first for holds/reasons.
- isswf-writing for the docs.

## Checks

- Focused tests for the changed tools, `node tests/isswf-misses.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
