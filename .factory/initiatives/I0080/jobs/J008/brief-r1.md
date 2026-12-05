# Job brief J008 / r1

## Identity and authorization

- Source: I0080 plan, J008. Coordinator 2026-12-06, within the I0080 start grant and the precedent of J007: the initiative PR #493 (initiative/I0080 → main) fails CI because `isswf-handoff coverage` reports J002, J004 and J006 commits as unreviewed although each has a passing review on the initiative branch.
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator merges this job to main through its own PR after a passing review and green CI (not through the initiative branch), because CI runs the coverage check from the PR head and the initiative PR must pick it up by merging main.
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Risk: MEDIUM. Counting too many reviews as coverage lets an unreviewed commit through.

## Objective

`reviewCoverage` counts the review chains of every job of an initiative whose paths the range changes, including jobs whose records are identical at `base` and `head`. Today it reads only jobs whose own record files differ between `base` and `head`. In the initiative-branch flow each job is closed on main with its records, so at the initiative PR those jobs' records are unchanged, their review chains are ignored, and the code they reviewed (on the initiative branch only) is reported as unreviewed (observed: PR #493, 16 commits of J002, J004, J006).

## Scope

- In:
  - `tools/isswf-handoff-coverage-core.mjs` `reviewCoverage`: build the reviewed jobs from every job directory at `head` under each initiative the range touches (`.isswf/` or `.factory/`), not only the job directories the diff names. Coverage itself still requires the review candidate to be an ancestor of `head` and only covers each review's base..candidate range.
  - Tests (RED first) in the existing coverage test files: an initiative range where one job's records are already on `base` and its reviewed code is only on `head` is covered; a commit outside every review range is still reported.
  - Docs that describe which jobs coverage reads (EN/ES), if any.
  - `.factory/verification.json` derivedFrom hashes for changed sources; budgets in `tooling/quality/test-budgets.json` if spawns change.
- Out: the integration gate; the plan commit guard; other jobs' scope.

## Grounding

- `tools/isswf-handoff-coverage-core.mjs` `reviewCoverage` (`touched`, `INITIATIVE_JOB`).
- CI run 47580391084 job 145863297519 on PR #493 (`unreviewed-commits`, base 1c7d9f51, head 998eec95).

## Pending decisions

- None.

## Methodology considered

- TDD: selected.
- Security: considered; only reviews whose candidate is in `head`'s history count, and only for their own base..candidate range, as today.

## Checks

- `node tests/isswf-handoff-coverage.mjs .` and the other `tests/isswf-handoff-coverage-*.mjs`
- `node tooling/quality/check-docs.mjs`, `git diff --check`, ESLint and knip with the CI commands
- `node tools/check-quality.mjs`
