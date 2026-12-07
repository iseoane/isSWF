# Job brief J003 / r1

## Identity and authorization

- Source: operator 2026-12-07 ("ok" to the coordinator's J003 proposal; see plan Decisions). Covered by the I0088 initiative start.
- Risk LOW: tests and a quality-check tool; no guard, grant or authority code.
- Target base: branch `i0088-j003` cut from the J001 head `1d1aaf215faf3bb01416898aca48870eb822ab67` (branch `i0088-j001`), because J001 changed `tests/isswf-director.mjs` and its Windows job tier cannot stamp until this job lands.
- Memory and index: Engram project `isswf` and Codegraph available to the coordinator; report actual use.
- Size: S

## Objective

See plan J003: `tests/isswf-director.mjs` and `tests/isswf-projects.mjs` pass on Windows with Linux behavior unchanged, and the director test stays within its spawn budget, so `node tools/isswf-verify.mjs --tier job` passes and stamps on Windows.

## Observed (coordinator and reviewer, Windows 11, Node 26.12.1)

- `tests/isswf-director.mjs:688` (686 at 45638c09): `continued.out.argv[0]` is the resolved `...\bin\claude.exe` from the test's fake bin, expected bare `claude`. The dry-run `continue` resolves the host on Windows (`resolveHost`, `tools/isswf-director.mjs:85-97`); Linux returns the bare command.
- `tests/isswf-projects.mjs:336`: `inventoryPath({ platform: 'linux', env: { ISSWF_INVENTORY: 'C:\\state\\projects.json' } })` is expected to throw `invalid-inventory-path` but does not on a Windows host: the absolute-path check likely uses the host `path` module rather than the target platform's. Confirm and fix where the defect is (code or test), keeping the platform parameter meaningful.
- `tools/check-test-budgets.mjs:83` says a failing script "is reported instead of judged", yet `:96` records the spawn count in `finally` and `:109` judges it, so a partial run of a failing test is reported as a budget excess (V002 I6). The director test counted 13 spawns against a budget of 11 (`tooling/quality/test-budgets.json:43`) in a partial run.

## Scope

- In: fix the two Windows failures; make check-test-budgets not judge a failing script's partial count (as its comment states), with a focused test if one exists for that tool (`tests/` search `check-test-budgets`); if the full director run on Windows exceeds 11 spawns, report the measured count on both the partial and full run and adjust the budget only with that evidence.
- Out: J001 behavior, director features, other tests.

## Acceptance

- `node tests/isswf-director.mjs .` and `node tests/isswf-projects.mjs .` pass on Windows; their Linux expectations are unchanged (bare `claude` on Linux still asserted).
- `node tools/check-test-budgets.mjs .` passes on Windows, and a failing script is reported as a failure, not as a budget excess.
- `node tools/isswf-verify.mjs --tier job` passes on Windows at the job head and writes a stamp.

## Methodology considered

- isswf-tdd: selected for the check-test-budgets behavior (RED: a failing script's partial count must not be judged). The two test fixes are test-only corrections: declare no-honest-RED with reason.
- isswf-debug: selected for the projects path check: one discriminating check of the cause.
- verification principles: not selected: no recovery or sweep.
- isswf-writing: not selected unless a guide states the budget rule; then update en/es.

## Checks

- Focused: the three tests/tools above; `node tests/verification-covers.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --tier job`. Record wall-clock times. Full check-quality is left for initiative close.

## Implementation unit

One unit; commit points: RED and GREEN for the budget tool, one commit per test fix.
