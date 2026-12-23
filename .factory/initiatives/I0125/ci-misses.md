# I0125 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-22; pull request #100 CI run 51044010328 at 72143755e3e47962484a4848b8e44e5ef0b9aa7b failed on windows-latest in `node tests/isswf-dispatch.mjs .` (line 2068, `record-dir-exists`)
- Candidate SHA that passed and passing review (verdict quoted): 5947df98e351add55bd9608955f2bfcf8c8c5afa at J002 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/isswf-dispatch.mjs:2082 and tests/isswf-dispatch.mjs:2255, loops over `[process.platform, 'win32']` launch the same platform twice on Windows and reuse the record directory; origin J002 A001
- Why not caught: the tests ran only on Linux before the pull request; the local tiers have no Windows run
- Attribution: check `node tests/isswf-dispatch.mjs .` (Linux only locally)
- Fix and regression, with status: J002 A003 291fe1957a6410bdb7ca6817a59c460b194aff77 runs each platform once; Windows passed in CI at 9a5affe69ee558940e5d67697cae1155eb81ff84
