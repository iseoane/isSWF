# Job brief J006 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("Ok" to adding J006, then "Ok" to starting J004-J006); I0085 J003 V004 F14, V005 F16, F17, V006 F18.
- Authorization: implement on branch `i0085-j006` in its worktree; commit there; no push, PR or merge. No live model calls. Risk LOW.
- Target base: ef8985fc4d7e515ec7af417d0c542a0fd83278ad (main after PR #488).

## Objective

See the J006 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `REVIEW.md`; a check only if the condition is mechanically checkable from data Git exposes.
- Out: guard code, the launcher, the record check.

## Notes

- AGENTS.md: a process rule observed violated whose condition is mechanically checkable becomes a check; otherwise it stays prose and the record says why. Whether a doc claim about path case has a matching test is judgment; say so if it stays prose.
- Keep REVIEW.md short; place the rule with the existing path-evidence wording.

## Methodology considered

- isswf-writing (agent-facing instructions): open its SKILL.md.

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`, and any test that reads REVIEW.md. Record wall-clock times.
