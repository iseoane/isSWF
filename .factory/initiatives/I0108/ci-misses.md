# I0108 misses

Late-recorded by the coordinator on 2026-12-19, after pull request #80 merged; observed while the pull request was open.

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50469713230 at 8d513b5a failed on windows-latest in `node tests/isswf-handoff.mjs .`
- Candidate SHA that passed and passing review (verdict quoted): f3f42d2694fdf68b1a8a799944acb897a1deee67 at J011 V004 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-handoff.mjs:327, a `findConsumers` call without injected `platform` and `env`, so on Windows it resolved `codegraph` from the runner's PATH; origin 9ada4a6d (J011 RED)
- Why not caught: the test ran only on Linux before CI; the job tier has no Windows run and the reviewer cannot run Windows
- Attribution: check `node tests/isswf-handoff.mjs .` (Linux only locally)
- Fix and regression, with status: J046 A003 02fad88b injects `platform: 'linux', env: {}`; green on windows-latest in run 50479269327; fixed

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50472439090 failed on windows-latest in `node tests/isswf-review-prepare.mjs .` (line 742)
- Candidate SHA that passed and passing review (verdict quoted): b405bb1d6b623329b8ecc5f7c65615648b7ff9b8 at J042 V002 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-review-prepare.mjs:741, `git worktree remove --force` leaves the directory with its `node_modules` links on Windows, so the next `worktree add` fails; origin 0fe1e5a0 (J042 RED)
- Why not caught: the Windows behavior of `git worktree remove` differs and no local Windows run exists
- Attribution: check `node tests/isswf-review-prepare.mjs .` (Linux only locally)
- Fix and regression, with status: J046 A004 e6da7dbc removes the directory before it is added again; green on windows-latest in run 50479269327; fixed

- Kind: ci-only
- Observer and evidence: coordinator, late-recorded 2026-12-19; pull request #80 CI run 50476109565: every test passed on windows-latest, but the job reached `timeout-minutes: 15` and was cancelled
- Candidate SHA that passed and passing review (verdict quoted): 5bc63e37d46b05c1c7250256c36f9e6bd1ab49c1 at J046 V002 (verdict: pass)
- Local checks on that candidate: `node tools/check-quality.mjs` and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): .github/workflows/quality.yml, the `Package and host discovery` job timeout too short once J046 round 2 added three tests to the Windows matrix (review preparation alone 189 s)
- Why not caught: no local measure of the Windows job duration; the brief did not ask for a timing estimate when tests were added to the Windows matrix
- Attribution: none
- Fix and regression, with status: J046 A005 d4c23496 sets 30 minutes; run 50479269327 green in 14 min 5 s; fixed

- Kind: later-fix
- Observer and evidence: coordinator, late-recorded 2026-12-19; local `node tools/check-quality.mjs` at the pull request head 8d513b5a failed in `unrunTests`
- Candidate SHA that passed and passing review (verdict quoted): 389e40a8678fce6d8b43c42fbe33e85644addb1a at J013 V001 (verdict: pass) and 6671bc5e88968b324e72443436417fef6d790929 at J018 V003 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job`; the full check runs once per initiative
- Missed defect (path:line, class, origin): tests/initiative-retrospective.mjs and tests/isswf-record-templates.mjs were not in the `tools/check-quality.mjs` test table, `tooling/quality/test-budgets.json` or `.factory/verification.json`; registration gap
- Why not caught: the job tier does not run `unrunTests`, which only the full check runs
- Attribution: check `node tools/check-quality.mjs` (initiative cost, not run per job)
- Fix and regression, with status: J046 A002 34092e10 and 8c17200e register both tests; fixed
