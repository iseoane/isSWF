# Job brief J005 / r2

Supersedes the [r1](brief-r1.md) placeholder.

## Identity and authorization

- Source: operator chat 2026-11-29 ("el punto 1 y 2 podríamos implementarlos si consideramos que mejoraría el rendimiento").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (test layout and gate timeouts); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. Only worker on the machine; timings valid.
- Target base: 931b99595c40787359d0e7fefda26a4deaa3c096.

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Ranking (from J004, Windows, ms / spawns)

release-package 470 s / 824; isswf-integration-gate 255 s / 1075; isswf-record-new 165 s / 731; isswf-verify 140 s / 526; isswf-plan-commit-guard 110 s / 549. Everything else is under 100 s.

## Design (decided by the coordinator)

- Split each of the five scripts above along its existing blocks, the way J003 split integrate and handoff: shared fixture code moves to `tests/support/<name>-fixture.mjs`, each new file runs standalone with `node tests/<file>.mjs .`, code is moved, not rewritten, and assertion call sites are counted before and after per original script.
- Aim for no resulting file above about 90 s on Windows. If a script's time is dominated by one indivisible case (for example one package build), say so and split only what helps.
- Each new file gets its own entry in the check-quality test table and in `tooling/quality/test-budgets.json` (measured; per-platform where a branch differs, e.g. release-package and Bun). Remove the entries of replaced files.
- Restore the default Windows timeouts (300 s; release-package 600 s) for every resulting file under 80 % of them; keep a raised timeout only where measured need remains, and say why.
- Update docs/en|es/development.md where they name these scripts or the raised timeouts.

## Scope

- In: the five scripts, new tests/support fixtures, tools/check-quality.mjs test table, test-budgets.json, .factory/verification.json hash if required, docs EN/ES development.md.
- Out: other tests, tools, CI workflow, check-quality logic.

## Checks

- Each new file passes alone; assertion counts equal per original script.
- Full check-quality on Windows: 2 runs at the candidate, compared with 2 runs at the target base (J004 head: 661/675 s for reference; re-measure the base only if the machine changed). Report the per-script table.
- Knip and ESLint (main checkout install), check-docs, git diff --check. Write A001 with "Candidate commit SHA:" of the final code commit and the heads where checks ran.

## Methodology considered

- isswf-performance: selected (before/after timings).
- test-value: selected only to keep every case (no deletions in this job).
- isswf-tdd, isswf-e2e, interview: declined (no behavior change).
