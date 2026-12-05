# Job brief J004 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("Ok" to adding J004, then "Ok" to starting J004-J006).
- Authorization: implement on branch `i0085-j004` in its worktree; commit there; no push, PR or merge. At most two live Pi calls to `nan/deepseek-v4-flash` through the launcher, each short with a timeout, to show the `isswf_git_*` tools registered for the researcher. No global or user settings changes; `npm ci --prefix tooling/quality --ignore-scripts` is allowed. Risk MEDIUM.
- Target base: ef8985fc4d7e515ec7af417d0c542a0fd83278ad (main after PR #488).

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md). Inputs: J003 records (V001 F3, A001 load-failure analysis), `tools/git-evidence-pi-extension.mjs`, `tools/isswf-pi-launch.mjs`.

## Scope

- In: `tools/git-evidence-pi-extension.mjs` and its test, `tools/isswf-pi-launch.mjs` and its test, `.agents/hosts/claude-code.md`, `docs/en/operations.md`, `docs/es/operations.md`, packaging or verification wiring the change requires.
- Out: the record check, `REVIEW.md`, other roles, `hooks/register.tsx`.

## Notes

- Prefer removing the `@earendil-works/pi-ai` import (for example a local schema helper) over resolving it from the factory root; check how Pi itself expects tool parameter schemas.
- The launcher import-checks the git evidence extension like the guards and refuses with `extension-load-failed`.
- Fix every review suggestion in the job; the operator wants no technical debt.

## Methodology considered

- isswf-security (read-only git evidence for a researcher) and isswf-writing for the docs: open both SKILL.md files.

## Checks

- `node tests/isswf-pi-launch.mjs .`, the git evidence extension tests, `node tooling/quality/check-docs.mjs`, `git diff --check`, ESLint on changed JS. Record wall-clock times.
