# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-11-29 ("Adelante coordinador! Vamos con J1+J2").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (changes the gate every PR relies on); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: a995b6b8d3b667122c24c4b450f49a9e1ba331db.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/check-quality.mjs` (and a small helper under `tooling/quality/` if cleaner); the matching passage of `docs/en/development.md` and `docs/es/development.md` if it describes order or duration.
- Out: test files, `tests/ci-minutes.mjs` semantics, CI workflow, ESLint/Knip config, removing `node --check`.
- Use async `spawn` with a pool; keep the 300 s Windows / 60 s other timeout per child. Keep steps that must stay ordered (unrun-tests check first, syntax, package materialize/verify which needs HEAD) correct; tests that read the source repository's Git state (for example `isswf-handoff coverage`) may run concurrently only if read-only, otherwise keep them serial and say why.
- On failure, report every failed script (not just the first) and exit nonzero.

## Checks

- `node tools/check-quality.mjs` passes at default concurrency and with concurrency 1; time both (wall clock) twice, plus the baseline at a995b6b8d3b667122c24c4b450f49a9e1ba331db, and record in the attempt.
- Negative control: a temporarily failing test makes the check fail and names it (revert before commit).
- `node tooling/quality/check-docs.mjs`, `git diff --check`.

## Methodology considered

- isswf-performance: selected (measured comparison).
- execution principles: selected (concurrent ownership of temp dirs).
- isswf-tdd, isswf-e2e, interview: declined (gate change verified by running the gate and a negative control).
