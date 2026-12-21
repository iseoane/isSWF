# I0121 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-21; pull request #96 CI run 50905216606 at f539067d9e42599d5b68708f22d7374aafcbc052 (code tip b053eb94a06a76c43bc324a414af7ed89eced563) failed on windows-latest in `node tests/isswf-dispatch.mjs .` (line 2608)
- Candidate SHA that passed and passing review (verdict quoted): fb523ccae9ff4d102f8e287a4e5cee4a18c9d153 at J004 V002 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-dispatch.mjs:2604, an OpenCode reviewer launch without a platform condition starts the POSIX stand-in `opencode`, which native Windows cannot start; the cases after it with `*` and `?` in a path and the over-limit unbound reviewer had the same gap; origin J004
- Why not caught: the tests ran only on Linux before the pull request; the job tier has no Windows run
- Attribution: check `node tests/isswf-dispatch.mjs .` (Linux only locally)
- Fix and regression, with status: J007 A003 2557e0b8b12d6ac5a5c1910be7ca48c5bc617120 runs the three cases only outside Windows; green on windows-latest in run 50907002044; fixed
