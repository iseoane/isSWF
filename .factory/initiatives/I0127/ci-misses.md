# I0127 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-23; pull request #104 CI run 51455185463 at 6f90f16958f54a89cf0ec0a60a80b836b2d12034 failed on windows-latest in `node tests/isswf-dispatch.mjs .` (line 708)
- Candidate SHA that passed and passing review (verdict quoted): 000bbc65685e44f18b36ad57eb046959b5f4568d at J007 V003 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tools/isswf-dispatch-core.mjs:1598, a product defect: on Windows the `Run:` line of a worker holds the full path of the home directory, because the directory is compared with the temporary home made for acpx; origin J007
- Why not caught: the case ran with the platform of the host only, and the local tiers have no Windows run
- Attribution: check `node tests/isswf-dispatch.mjs .` (Linux only locally)
- Fix and regression, with status: J020 A001 71a11784ed1927cbcb94bf7b61cd3eecdb8d6ab8 reads the environment of the caller; the case with `platform: 'win32'` now runs on Linux; Windows CI pending when this block was written

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-23; the same run failed on ubuntu-latest in `node tests/isswf-foreign-projects.mjs .`
- Candidate SHA that passed and passing review (verdict quoted): 54ff0097754e6a873d10a0de79e76afcd8979262 at J009 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/isswf-foreign-projects.mjs:121, a test defect: with `core.autocrlf=true` the prepared worktree holds the shell stand-in with CRLF and it cannot run; origin J009
- Why not caught: CI gives `core.autocrlf=true` to its platform job and the local tiers do not
- Attribution: check `node tests/isswf-foreign-projects.mjs .` (without the Git configuration of CI)
- Fix and regression, with status: J020 A001 71a11784ed1927cbcb94bf7b61cd3eecdb8d6ab8 adds a `.gitattributes` to the fixture; it passes locally with and without that configuration

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-23; the same run failed on windows-latest in `node tests/run-usage.mjs .` (line 447)
- Candidate SHA that passed and passing review (verdict quoted): e9faa2774a72254885092f2ea0339e78c7e83f09 at J016 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/run-usage.mjs:447, a test defect: `gitCommonDir` writes the drive letter in lower case on purpose and the expected value keeps the one of the host; origin J016
- Why not caught: the local tiers have no Windows run
- Attribution: check `node tests/run-usage.mjs .` (Linux only locally)
- Fix and regression, with status: J020 A001 71a11784ed1927cbcb94bf7b61cd3eecdb8d6ab8 expects the lower-case letter; Windows CI pending when this block was written
