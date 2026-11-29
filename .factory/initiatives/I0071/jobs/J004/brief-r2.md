# Job brief J004 / r2

Supersedes the [r1](brief-r1.md) placeholder.

## Identity and authorization

- Source: operator chat 2026-11-29 ("como hacemos que esos mjs no se vuelvan a disparar en tiempos?").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (adds failing conditions to the gate every PR relies on); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. Only worker on the machine; timings valid.
- Target base: 94827754a8772928d5cc028aa188bdfc3132d6c0.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Design (decided by the coordinator)

- Spawn counting: `check-quality` starts each script with a small preload (`--import` of a module under `tooling/quality/`, passed through `NODE_OPTIONS` so nested Node children inherit it) that wraps `child_process` spawn/exec/execFile/fork and their Sync forms and appends one line per spawn to a per-script file named by an environment variable. The count for a script is the total over its whole process tree. No change to any test or tool.
- Budgets: `tooling/quality/test-budgets.json`, `{ "<script path>": <max spawns> }`, initialised from a measured run (the observed count, no headroom). A script fails when its count exceeds the budget by more than 10 % or 5 spawns, whichever is larger; the message names the script, count and budget and how to update the file. A script missing from the file fails with a message to add it. Lowering a budget is a one-line edit.
- Timeout margin: per script, elapsed / its own timeout (300 s Windows, 60 s otherwise, 600 s release-package). Above 50 % it is listed as a warning in the final output; above 80 % it fails even if the script passed.
- Final JSON gains a `scripts` object: per script, `ms`, `spawns`, `budget`, `timeoutShare`. Existing keys unchanged.
- `ISSWF_CHECK_BUDGETS=off` disables only the budget and margin failures (still reported), for local exploration; CI never sets it. Document both in docs/en|es/development.md.

## Scope

- In: `tools/check-quality.mjs`, new module(s) under `tooling/quality/`, `tooling/quality/test-budgets.json`, a focused test of the counting and budget logic (in `tests/`, listed in check-quality), docs EN/ES development.md.
- Out: tests and tools other than the above; CI workflow.

## Checks

- Focused test: counting through nested children, budget pass, over-budget failure message, missing-entry failure, margin warning and failure, `ISSWF_CHECK_BUDGETS=off`.
- Full `check-quality` passes; record wall clock for 2 runs and compare with 2 runs at the target base to measure counting overhead.
- Negative control: lower one budget below its count and see the named failure; revert.
- Knip and ESLint (from the main checkout's install with this config), check-docs, `git diff --check`. Write A001 with the numbers.

## Methodology considered

- isswf-performance: selected (overhead measurement).
- isswf-tdd: selected for the budget/margin logic (cheap seam).
- isswf-e2e, interview: declined.
