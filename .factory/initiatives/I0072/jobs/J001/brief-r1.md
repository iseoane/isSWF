# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-11-30 ("P1 y P4 juntos"); retrospective `.factory/retrospectives/2026-11-30-session-close.md` P1 and P4.
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk LOW (verification rows only); merge authorized under the standing rule.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: 562ca2e7fae2d9b178f8a08e9265f1a837088803.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Design

- P1: add a `release-package` row (`node tests/release-package.mjs .`, cost `job`, both platforms, timeout at least 900 s on Windows) whose `covers` are the paths whose change it tests: find them from what the test builds and exercises (at least `tools/state-migration.mjs`, `tools/build-release.mjs`, `tools/release-source.mjs`, `package.json` and the package allowlists). Do not cover all of `tools/`: it takes about 460 s.
- P4: change the `dead-code` row to cost `job`. Knip takes about 5 s locally on Windows and exits 0; add `win32` to its platforms if it passes on Windows from a clean worktree, otherwise keep linux and record why.
- Follow the manifest rules in `docs/en/operations.md` (verification file, hashes, stale check); refresh whatever `isswf-verify --stale` requires.

## Scope

- In: `.factory/verification.json`, its tests if the row schema needs a fixture, docs only if they list the rows.
- Out: tool behavior, check-quality, CI workflow.

## Checks

- `isswf-verify --tier job` on a sample diff touching `tools/state-migration.mjs` selects release-package; one touching only docs does not. Knip row runs and passes.
- check-docs, isswf-verify --stale, git diff --check, the tests of isswf-verify. Write A001 with "Candidate commit SHA:".

## Methodology considered

- tdd, interview, performance: declined (configuration change).
