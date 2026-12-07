# Job brief J004 / r1

## Identity and authorization

- Source: retrospective `.factory/retrospectives/2026-12-07-i0076.md` P4; operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1").
- Authorization: started; merge into `initiative/I0091` after a passing review and green checks. Risk MEDIUM (record check and pane parse launch lines; not authority code).
- Target base: `initiative/I0091`; checkpoint is the main commit that starts this job.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-pi-launch.mjs` already returns `sessionId` in its result, but `docs/durable-work.md` ("Record the launch identity") says a launcher-started Pi child has no `Run:` form because the record checker and the initiatives pane accept only `claude agent=`, `claude session=` and `pi child=`; so the identity is written by hand in the body and was omitted twice (I0076 J006 A003, J010 A001).
  - Add a `Run:` form for a launcher Pi run (for example `- Run: pi session=<sessionId>`), accepted by the record check (`parseRunLine` and related in `tools/isswf-record-check-core.mjs`), `isswf-record-new --run`, and the initiatives pane reader if it parses `Run:` lines.
  - Update `docs/durable-work.md`, `.agents/hosts/claude-code.md` (Pi child "Evidence") and any en/es guide that lists the forms, so the coordinator records `--run "pi session=<id>"` from the launcher result.
- Out: changing the launcher's run behavior; dispatch guards.

## Checks

- Focused tests for the record check, record-new and the pane reader (`node tests/isswf-record-check.mjs .`, `node tests/isswf-record-new-create.mjs .`, and the pane tests touched), on Linux, with path handling that holds on Windows; `node tooling/quality/check-docs.mjs`; `git diff --check <base> HEAD`; record wall-clock times. TDD: a failing test for a record carrying `- Run: pi session=<id>`.
