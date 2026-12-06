# Job brief J001 / r1

## Identity and authorization

- Source: I0083 plan, J001. Operator 2026-12-05 approved the initiative order ("Adelante") that includes I0083 J001; starting an initiative grants all its jobs.
- Authorization:
  - The worker may run the checks and tests named below on this machine to measure them, and may write only `.factory/initiatives/I0083/jobs/J001/report.md`, committing it on the job branch.
  - No tool, test or configuration change. No package install (`npm ci`, `npm install`).
  - The coordinator reviews the report and merges it.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Correction budget: 1 cycle.
- Risk: LOW (report only).
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md). The worker role is assigned instead of the researcher because the report needs measurements from a shell.

## Scope

- In:
  - Measure peak resident memory (sum over the process tree) and peak process count for `node tools/isswf-verify.mjs --project <checkout> --tier job`, `node tools/check-quality.mjs`, and the three slowest `tests/*.mjs` scripts (find them from `tooling/quality/test-budgets.json` or timing). Use `/usr/bin/time -v` and a sampling loop over `ps`; record the exact commands, the machine's core count and memory, and the commit.
  - Read how `tools/check-quality.mjs` and `tools/isswf-verify.mjs` spawn children and set concurrency, and the I0070 machine-wide ledger, to explain how N concurrent runs from parallel jobs (Claude and Pi) add up.
  - Compare at least: a machine-wide lock or semaphore under the user's temp or state directory; reuse of the I0070 ledger; lowering per-run concurrency when other runs exist. For each, stale-lock recovery and Windows behaviour (state what is unknown without a Windows run).
  - Recommend one mechanism, a default limit configurable in setup, and S/M implementation jobs.
- Out: implementing anything.

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`.
