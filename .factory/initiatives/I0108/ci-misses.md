# I0108 misses

Late-recorded by the coordinator on 2026-12-19, after pull request #80 merged; observed while the pull request was open.

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50469713230 at 228a3cf8 failed on windows-latest in `node tests/isswf-handoff.mjs .`
- Candidate SHA that passed and passing review (verdict quoted): fa119067403ab03c45a2f3fc8e068c4361e8352c at J011 V004 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-handoff.mjs:327, a `findConsumers` call without injected `platform` and `env`, so on Windows it resolved `codegraph` from the runner's PATH; origin c7380ba9 (J011 RED)
- Why not caught: the test ran only on Linux before CI; the job tier has no Windows run and the reviewer cannot run Windows
- Attribution: check `node tests/isswf-handoff.mjs .` (Linux only locally)
- Fix and regression, with status: J046 A003 4edb054e injects `platform: 'linux', env: {}`; green on windows-latest in run 50479269327; fixed

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50472439090 failed on windows-latest in `node tests/isswf-review-prepare.mjs .` (line 742)
- Candidate SHA that passed and passing review (verdict quoted): 4f0a4cfc2bdea88a96e93a39eae76aca4ba2d349 at J042 V002 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-review-prepare.mjs:741, `git worktree remove --force` leaves the directory with its `node_modules` links on Windows, so the next `worktree add` fails; origin 57bc7409 (J042 RED)
- Why not caught: the Windows behavior of `git worktree remove` differs and no local Windows run exists
- Attribution: check `node tests/isswf-review-prepare.mjs .` (Linux only locally)
- Fix and regression, with status: J046 A004 80fa26fa removes the directory before it is added again; green on windows-latest in run 50479269327; fixed

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50476109565: every test passed on windows-latest, but the job reached `timeout-minutes: 15` and was cancelled
- Candidate SHA that passed and passing review (verdict quoted): 5ca5af875077c23b0ce0e1f7f43f6d1771399a00 at J046 V002 (verdict: pass)
- Local checks on that candidate: `node tools/check-quality.mjs` and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): .github/workflows/quality.yml, the `Package and host discovery` job timeout too short once J046 round 2 added three tests to the Windows matrix (review preparation alone 189 s)
- Why not caught: no local measure of the Windows job duration; the brief did not ask for a timing estimate when tests were added to the Windows matrix
- Attribution: none
- Fix and regression, with status: J046 A005 5f7d252f sets 30 minutes; run 50479269327 green in 14 min 5 s; fixed

- Kind: later-fix
- Observer and evidence: coordinator, late-recorded 2026-12-19; local `node tools/check-quality.mjs` at the pull request head 228a3cf8 failed in `unrunTests`
- Candidate SHA that passed and passing review (verdict quoted): c3c91dd52e1744d47b1d14047b572731413461c5 at J013 V001 (verdict: pass) and f6c59a31eeb6a49140eb0aadabbf46f0ed629686 at J018 V003 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job`; the full check runs once per initiative
- Missed defect (path:line, class, origin): tests/initiative-retrospective.mjs and tests/isswf-record-templates.mjs were not in the `tools/check-quality.mjs` test table, `tooling/quality/test-budgets.json` or `.factory/verification.json`; registration gap
- Why not caught: the job tier does not run `unrunTests`, which only the full check runs
- Attribution: check `node tools/check-quality.mjs` (initiative cost, not run per job)
- Fix and regression, with status: J046 A002 afbba7d2 and 3434791a register both tests; fixed
