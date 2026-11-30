# Job brief J003 / r2

Supersedes the [r1](brief-r1.md) placeholder.

## Identity and authorization

- Source: operator chat 2026-11-30 (option 2: "2"), after J001 showed that `isswf-verify --tier job` runs every job-cost check, so a `release-package` row would add about 258 s to every job.
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (it narrows which checks judge a job); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: the `main` head after J001 merges (given in the dispatch).

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Design (decided by the coordinator)

- Changed paths: the union of `git diff --name-only <base> HEAD` and tracked changes in the working tree, with renames counting both names. If the list cannot be read, run every job-cost check (fail open toward more checks) and say so in the result.
- Match: a `covers` entry ending in `/` matches every path under it; any other entry matches that exact path. An empty `covers` means the check always runs on the job tier.
- `--tier job` runs a job-cost check only when some changed path matches its `covers`. Unselected checks get status `not run` with a message such as `no changed path under its covers`, like checks of another tier; they do not fail the run.
- Unchanged: `--tier initiative` and `--record` run every check of their costs; `--only` runs the named check; `--table` and `--stale` are unchanged.
- The verification stamp (`writeStamp`) must not claim a job tier "ran" any more broadly than today: keep its condition consistent with checks left `not run` by selection, and say in A001 how you checked it.
- Add the `release-package` row: `node tests/release-package.mjs .`, cost `job`, platforms linux and win32, timeout 900 s, `covers` as J001 A001 found (`tools/state-migration.mjs`, `tools/build-release.mjs`, `tools/release-source.mjs`, `tools/bun-release.mjs`, `tools/factory-package.mjs`, `tools/project-state.mjs`, `tools/isswf.mjs`, `package.json`, `.claude-plugin/`, `.factory/templates/`, `tests/release-package.mjs`).
- Review the existing rows' `covers` only where an obvious gap would now drop a check that used to run (for example a check whose covers miss its own test file); list any change in A001.
- Docs EN/ES: `docs/en|es/operations.md` (the `isswf-verify` section) describes the selection.

## Scope

- In: `tools/isswf-verify.mjs`, its tests (`tests/isswf-verify*.mjs`, `tests/support/verify-fixture.mjs`), `.factory/verification.json`, `tooling/quality/test-budgets.json` if counts change, docs EN/ES.
- Out: check-quality, CI workflow, the verification guard's own logic unless a test shows it depends on the old behavior (then stop and report).

## Checks

- New tests: a diff under a covered directory selects the check; an unrelated diff leaves it `not run` with the message; empty covers always runs; an unreadable diff runs everything; uncommitted tracked change counts; initiative tier and `--only` unchanged.
- `isswf-verify --tier job` in the worktree against its base: release-package selected only when its paths change (show both cases, for example with a scratch commit you then drop).
- tests/isswf-verify*.mjs, tests/isswf-verification-guard.mjs, check-docs, isswf-verify --stale, git diff --check, ESLint and Knip (main checkout install via the existing junction). Write A001 with "Candidate commit SHA:".

## Methodology considered

- isswf-tdd: selected for the selection rule. interview: declined (operator decided). security: declined (fails open toward more checks; enforcement points unchanged).
