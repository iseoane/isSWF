# Job brief J003 / r2

## Identity and authorization

- Source: I0079 plan; operator initiative-wide start 2026-12-03 ("Acabemos las iniciativas arrancadas").
- Authorization: implement, commit on the job branch; the coordinator pushes and opens the PR. Merge stays with the operator. Risk MEDIUM.
- Target base: aa3b51bbf7fd8c46253416f2521c2e9a8fc323e6 (includes J002, PR #476).
- Correction budget: 2 cycles.
- r2 replaces r1: grounding, scope paths and person-approval note added.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `.factory/templates/job-brief.md` (a "Memory and index" identity line: Engram project and whether Engram and Codegraph are available), `.factory/templates/attempt.md` and `.factory/templates/review.md` (a "Memory and index" line: consulted, saved, unavailable, or not useful with a reason), `.agents/roles/worker.md`, `.agents/roles/researcher.md`, `.agents/roles/planner.md` (require that line), the coordinator skill's brief section only to fill the new brief line, `tools/isswf-record-check-core.mjs` (report a missing line only when the record's brief says a tool is available), its test, and any guide that lists record fields (EN/ES).
- Out: hooks that detect non-use (J004); installing tools; reviewer profile changes beyond what the template needs.

## Grounding

- `tools/isswf-record-check-core.mjs:66` `REQUIRED_FIELDS` and `:71` `fieldViolations`; `:179` is where checks per record kind are combined, and `newRecord === true` gates checks that must not apply to historical records. The new line must be checked only on new records, so historical records stay valid.
- `.agents/skills/isswf-coordinator/SKILL.md:123-127` already says to use Engram with the explicit project identity and Codegraph first; the brief line carries that identity to children.
- `.agents/roles/researcher.md:21,36` and `planner.md:13,27` mention Engram and Codegraph but require no report line.
- `tools/isswf-memory-check.mjs` (J002) reports availability per host; the coordinator may cite it to fill the brief line.

## Pending decisions

- None. The touched role profiles (`.agents/roles/*.md`) are under REVIEW.md "Always needs a person"; the operator approves at merge.

## Methodology considered

- isswf-tdd: for the record-check rule (missing line flagged only when the brief says available; not flagged on historical records).
- isswf-writing: for profiles, templates and EN/ES guides.

## Checks

- `node tests/<record-check test>.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --tier job --project <checkout>`.
