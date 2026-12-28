# I0140 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-28; pull request #137 CI run 52270187650 at 27fa55bfaade782c3b15eadb2a8404388aa89158 failed on windows-latest in `node tests/isswf-dispatch.mjs .` with `opencode --version failed: spawn ... ENOENT`
- Candidate SHA that passed and passing review (verdict quoted): 04e85d54b70b43c9830d70d8f9c091a1c1f227da at J002 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/isswf-dispatch.mjs:2599, a test defect: the case of the automatic choice launches the four hosts, and the stand-in of OpenCode is a POSIX script that Windows cannot start. The older cases of that stand-in already do not run there. Origin J002
- Why not caught: Windows runs only in CI. The worker and the reviewers did not compare the new case with the condition of the older ones
- Attribution: a gap of the local run, which has no Windows; the platforms of the check in `.factory/verification.json` are right
- Fix and regression, with status: J004 leaves OpenCode out of that loop on Windows, as the older cases do. The CI of the pull request is the regression
