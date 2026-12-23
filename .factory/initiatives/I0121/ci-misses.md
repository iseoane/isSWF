# I0121 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-21; pull request #96 CI run 50905216606 at 8a535c27b53a1c35d132f59a47260ecb3d3bc91f (code tip 2dac35d930265e67ae5cb61bed93ecba35b4290b) failed on windows-latest in `node tests/isswf-dispatch.mjs .` (line 2608)
- Candidate SHA that passed and passing review (verdict quoted): 20f05a6f0c2766f7749537f0bd36dbac19add3d9 at J004 V002 (verdict: pass)
- Local checks on that candidate: focused tests and `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tests/isswf-dispatch.mjs:2604, an OpenCode reviewer launch without a platform condition starts the POSIX stand-in `opencode`, which native Windows cannot start; the cases after it with `*` and `?` in a path and the over-limit unbound reviewer had the same gap; origin J004
- Why not caught: the tests ran only on Linux before the pull request; the job tier has no Windows run
- Attribution: check `node tests/isswf-dispatch.mjs .` (Linux only locally)
- Fix and regression, with status: J007 A003 89c3d1a282c177e998f0f80e4e7b21f00f29be51 runs the three cases only outside Windows; green on windows-latest in run 50907002044; fixed
