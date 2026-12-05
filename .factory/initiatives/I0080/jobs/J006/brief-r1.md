# Job brief J006 / r1

## Identity and authorization

- Source: I0080 plan, J006.
- Authorization: operator start of I0080 on 2026-12-05 ("adelante, coordinador te dejo al mando"); it grants all I0080 jobs and their integration after a passing review. The writer implements and commits on the job branch only. The coordinator integrates into `initiative/I0080` (opt-in initiative-branch flow), so there is no per-job PR.
- Target base: main at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See J006 in [plan.md](../../plan.md). The verification commit guard refuses a commit that leaves any `derivedFrom` hash in `.factory/verification.json` stale against its source file, as the commit would record it. Its refusal names the path and the fix: recompute the hash.

## Scope

- In: `tools/isswf-verification-guard-core.mjs` and its tests. Reuse `staleEntries` and `parseVerification` from `tools/isswf-verify.mjs` (lines 62-100) through a shared export if needed.
- Out: verify tiers, the CI workflow.

## Grounding

- The guard and hook wiring are in `tools/isswf-verification-guard-core.mjs`. The plan commit guard, `tools/isswf-plan-commit-guard-core.mjs`, shows how to read the index.

## Checks

- the focused tests of the changed tool;
- `node tooling/quality/check-docs.mjs` and `git diff --check`;
- ESLint and knip with the CI commands (`npm ci --prefix tooling/quality --ignore-scripts` first);
- `node tools/isswf-verify.mjs --project <worktree> --tier job` at the final code commit, which writes the job-tier stamp integration needs;
- `.factory/verification.json` covers and `tooling/quality/test-budgets.json` kept correct. Run no POSIX-only path handling, because the CI matrix runs windows.

## Methodology considered

- TDD: RED commit (failing behavioral test alone), then GREEN.
