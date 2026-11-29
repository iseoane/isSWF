# Job brief J002 / r1

## Identity and authorization

- Source: operator chat 2026-11-29 ("Adelante coordinador! Vamos con J1+J2").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk LOW-MEDIUM (test-only); merge authorized under the standing rule.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: a995b6b8d3b667122c24c4b450f49a9e1ba331db.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tests/isswf-integrate.mjs` (211 s), `tests/isswf-handoff.mjs` (201 s), `tests/isswf-verify.mjs` (94 s); a shared helper in `tests/` only if `tests/git-fixture-helper.mjs` or an existing helper fits.
- Out: `tools/`, `tools/check-quality.mjs`, other tests.
- Approach: build the common base repository once per test file (init, config, initial commits) and give each case an isolated copy (`fs.cp` recursive or `git clone --local --no-hardlinks`), then apply only the case-specific steps. Also merge consecutive git calls where one invocation is equivalent. Preserve every assertion, case and the isolation between cases; Windows and Linux paths.

## Checks

- Each changed test passes; time each (wall clock) twice before at a995b6b8d3b667122c24c4b450f49a9e1ba331db and twice after, and count git spawns (for example by wrapping the helper), recorded in the attempt.
- Negative control: break one assertion target temporarily to confirm a case still fails (revert before commit).
- `git diff --check`.

## Methodology considered

- isswf-performance: selected (measured comparison).
- test-value: considered; no case removal is in scope.
- isswf-tdd, isswf-e2e, interview: declined (behavior unchanged; tests are the subject).
