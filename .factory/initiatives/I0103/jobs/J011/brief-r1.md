# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J011, r1
- Source issue or request: CI failure on PR #67 at 2cc0fe9aba013f9b63b37387e1341dbbfdb5a446 (run 49722238986, windows-latest).
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start; fix forward of a CI failure.
- Repository and permitted side effects: `iseoane/isSWF`; commits on `i0103-j011`; merge into `initiative/I0103` after review and a job-tier stamp.
- Operation ownership: coordinator implements inline; an independent reviewer judges.
- Memory and index: Engram project `isswf` available; Codegraph not needed.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-debug.
- Risk: LOW. One helper of one test file.

## Objective

- Observable outcome: `tests/isswf-dispatch.mjs` gives the same result on Windows whatever the case of the inherited PATH variable.
- Cause: `envFor` (`tests/isswf-dispatch.mjs:188-200`) spreads `process.env` into a plain object and adds `PATH`. Under PowerShell the inherited key is `Path`, so both keys exist, and `resolveHost` (`tools/isswf-director.mjs:90`) reads the first one, without the stand-in Pi directory. Git Bash spells it `PATH`, so local runs did not show it. A real process environment has one such variable, so the product is not affected.

## Scope and acceptance

- Included: `envFor`; the `ci-only` miss record.
- Explicit exclusions: product code; other tests.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .` passes on Windows with the variable spelled `Path` and no real Pi on it, and fails at the base under the same conditions.
  2. It passes with `PATH`, and CI passes on Linux and Windows on the new head.
- Methodology considered: isswf-debug selected (reproduction above). isswf-tdd not selected: the failing test at the base is the regression evidence.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec and Standards, on the delta only.
- Constraints: `isswf-reviewer` through `isswf dispatch`, Claude Opus medium, read-only.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the merge of `main` into `i0103-j011` that carries this brief.
- Target codebase base (full Git SHA): 2cc0fe9aba013f9b63b37387e1341dbbfdb5a446
- Pending decisions: None.

## Execution and checkpoints

- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: two review rounds, one correction cycle.
