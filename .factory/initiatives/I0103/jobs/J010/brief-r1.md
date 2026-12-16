# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J010, r1
- Source issue or request: CI failure on PR #67 at 0f123a9a36d5738ba9a66009adc71c272b194495 (run 49715453347).
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start; fix forward of a CI failure.
- Repository and permitted side effects: `iseoane/isSWF`; commits on `i0103-j010`; merge into `initiative/I0103` after review and a job-tier stamp.
- Operation ownership: coordinator implements inline; an independent reviewer judges.
- Memory and index: Engram project `isswf` available; Codegraph not needed.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-debug.
- Risk: LOW. A test, a code comment and one historical guide paragraph.

## Objective

- Observable outcome: CI passes on the initiative pull request.
- Cause: J006 (ac5af0cd) removed the reverse-route sections from `.agents/hosts/claude-code.md`, because `isswf dispatch` is the only route. `tests/j030-reverse-protocol.mjs:267-272` still requires one of them. The test runs only in CI (`.github/workflows/quality.yml:219`), so local checks did not report it. J007's brief keeps `tools/pi-jsonl-projection.mjs`.

## Scope and acceptance

- Included: the stale assertions of `tests/j030-reverse-protocol.mjs`; the header comment of `tools/pi-jsonl-projection.mjs:3`; the dangling link in `.agents/hosts/claude-code-evidence.md:24`; the `ci-only` miss record.
- Explicit exclusions: removing the projection tool; restoring the retired route; any change to CI.
- Acceptance criteria:
  1. `node tests/j030-reverse-protocol.mjs .` passes, and every assertion about the projection tool's own behavior remains.
  2. No shipped text names the removed guide sections as current.
  3. `node tooling/quality/check-docs.mjs`, `node tests/stale-statements.mjs .` and `git diff --check` pass, and CI passes on the new head.
- Methodology considered: isswf-debug selected (cause above). isswf-tdd not selected: the failing CI step is the failing test. isswf-writing not selected: one historical sentence.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec and Standards, on the delta only.
- Constraints: `isswf-reviewer` through `isswf dispatch`, Claude Opus medium, read-only.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the merge of `main` into `i0103-j010` that carries this brief.
- Target codebase base (full Git SHA): 0f123a9a36d5738ba9a66009adc71c272b194495
- Pending decisions: None.

## Execution and checkpoints

- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: two review rounds, one correction cycle.
