# I0125 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-22; pull request #100 CI run 51044010328 at 81215906ba499dfbddbd84d46d53dafe95ba94a5 failed on windows-latest in `node tests/isswf-dispatch.mjs .` (line 2068, `record-dir-exists`)
- Candidate SHA that passed and passing review (verdict quoted): 4667af5e351b0c55303b19c0b16d23583184a755 at J002 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/isswf-dispatch.mjs:2082 and tests/isswf-dispatch.mjs:2255, loops over `[process.platform, 'win32']` launch the same platform twice on Windows and reuse the record directory; origin J002 A001
- Why not caught: the tests ran only on Linux before the pull request; the local tiers have no Windows run
- Attribution: check `node tests/isswf-dispatch.mjs .` (Linux only locally)
- Fix and regression, with status: J002 A003 e43fead5999fab965fc731faf275ab37ff912e56 runs each platform once; Windows passed in CI at f1f288a30cd3578194e3a410fd08ad20d269601d
