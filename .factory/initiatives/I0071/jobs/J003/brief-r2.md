# Job brief J003 / r2

Supersedes the [r1](brief-r1.md) placeholder with the J001/J002 results in [plan.md](../../plan.md).

## Identity and authorization

- Source: operator chat 2026-11-29 ("adelante con el j003").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (test layout plus the gate's default concurrency); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. This is the only worker running, so its wall-clock timings are valid.
- Target base: f800779978933382be33ae677532b9624ebb5159.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tests/isswf-integrate.mjs`, `tests/isswf-handoff.mjs`, new sibling test files (for example `tests/isswf-handoff-coverage.mjs`), a shared fixture module under `tests/support/` if needed, `tools/check-quality.mjs` (task table and the default cap), `docs/en/development.md` and `docs/es/development.md` if the cap changes.
- Out: `tools/` other than check-quality, other tests, CI workflow.
- Split along the existing top-level blocks (handoff already has separate blocks: SHA-256 vectors, review handoff generation, coverage with real Git, coverage core with injected git). Each new file must be self-contained (own temp dir and cleanup), take the source root argument like the others, and be listed in check-quality so `unrun-tests` passes. Move code; do not rewrite assertions.
- Then raise the default cap only to the highest value (try 3 and 4) at which a full run passes with no timeout on this quiet machine; keep 2 if neither does. Keep the 300 s per-script limit.

## Checks

- Each new and changed test passes; every original case appears in exactly one file (state how you checked it, e.g. a count of assertions or case names before and after).
- `node tools/check-quality.mjs` passes at the chosen default; record wall clock for 2 runs, plus each new file's standalone time once.
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
- Write the attempt record A001 in `.factory/initiatives/I0071/jobs/J003/` with these numbers.

## Methodology considered

- isswf-performance: selected (measured comparison).
- test-value: considered; no case removal in scope.
- isswf-tdd, isswf-e2e, interview: declined (no behavior change).
