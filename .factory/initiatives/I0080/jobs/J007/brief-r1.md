# Job brief J007 / r1

## Identity and authorization

- Source: I0080 plan, J007. Operator 2026-12-05 chose option 1: add this job to I0080 to fix the plan commit guard defect that blocks merging `origin/main` into the J003 branch (J004 V003 F9).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator merges this job to main through its own PR after a passing review and green CI (not through the initiative branch), because the guard that refuses the merge is loaded from main.
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Risk: MEDIUM. A guard that exempts too much lets an unreviewed record through.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

While a merge is in progress (`MERGE_HEAD` exists), the plan commit guard judges an attempt or review record that a merge parent other than `HEAD` already carries, with the same content, as not new. Today such a record is judged against the current branch's record-check rules as if it were written in this commit, so merging `origin/main` into an initiative job branch refuses records main accepted (observed: 16 I0085 records refused in the I0080 J003 merge, `changed-path-missing` and `check-without-commit`).

## Scope

- In:
  - `tools/isswf-plan-commit-guard-core.mjs` (and its command wrapper if needed): treat a record whose staged content equals its content in any `MERGE_HEAD` parent as carried by the merge, not new; a record changed relative to every parent stays judged as today.
  - A test in `tests/isswf-plan-commit-guard.mjs` (RED first): a merge that brings a record from the other parent is allowed; a merge that also edits that record is still judged; a non-merge commit is unchanged.
  - Docs that describe what the guard judges as new (EN/ES), if any.
  - `.factory/verification.json` derivedFrom hashes for changed sources; budgets in `tooling/quality/test-budgets.json` if spawns change.
- Out: record-check rules themselves; the integration gate; other jobs' scope.

## Grounding

- I0080 J004 V003 F9 (`.factory/initiatives/I0080/jobs/J004/V003.md` on `origin/initiative/I0080`).
- `tools/isswf-plan-commit-guard-core.mjs` `recordViolations` (`isNew`, `before`).

## Pending decisions

- None.

## Methodology considered

- TDD: selected.
- Security: considered; the exemption is limited to byte-identical content from a real merge parent, so it adds no unreviewed text.

## Checks

- `node tests/isswf-plan-commit-guard.mjs .`, `node tests/isswf-record-check.mjs .`
- `node tooling/quality/check-docs.mjs`, `git diff --check`, ESLint and knip with the CI commands
- `node tools/check-quality.mjs`
