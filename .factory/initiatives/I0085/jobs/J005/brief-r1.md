# Job brief J005 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("Ok" to starting J004-J006); recurring finding J002 V006 F14, J003 V003 F13 and later rounds.
- Authorization: implement on branch `i0085-j005` in its worktree; commit there; no push, PR or merge. No live model calls. `npm ci --prefix tooling/quality --ignore-scripts` is allowed. Risk MEDIUM (a new record-check rule can refuse commits).
- Target base: ef8985fc4d7e515ec7af417d0c542a0fd83278ad (main after PR #488).

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-record-check.mjs` and its core and test, the attempt template only if its Changed paths wording must say what to list, `docs/durable-work.md`, verification wiring.
- Out: review records, the launcher, `REVIEW.md`.

## Notes

- Decide and document what Changed paths means for an attempt: the files of base..candidate as recorded in that attempt. Records committed between attempts appear in that diff; decide whether record paths under the initiative are exempt, and say why.
- Fail open (with a note) when a SHA does not resolve, as the guards do elsewhere; never refuse on missing Git data.
- Existing committed records must keep passing, or the rule applies only to new records; check the repository's own records.
- Fix every review suggestion in the job; the operator wants no technical debt.

## Methodology considered

- isswf-tdd for the rule (cheap local regression); design principles for the check contract.

## Checks

- The record-check test, `node tools/isswf-record-check.mjs` over this repository's records, `node tooling/quality/check-docs.mjs`, `git diff --check`, ESLint on changed JS. Record wall-clock times.
