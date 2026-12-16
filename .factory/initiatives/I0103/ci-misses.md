# CI misses

## Misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-16. CI run https://github.com/iseoane/isSWF/actions/runs/49715453347 failed at 0f123a9a36d5738ba9a66009adc71c272b194495 on Linux and Windows, step `node tests/j030-reverse-protocol.mjs .`: "host guide owns the portable projection section".
- Candidate SHA that passed and passing review (verdict quoted): the initiative head 0f123a9a36d5738ba9a66009adc71c272b194495; its last job candidate 34cf715e796a9ae4ea60a17944f981cbf9e65e32 at J008 V002 (verdict: pass). The defect entered with J006, commit ac5af0cd.
- Local checks on that candidate: `isswf-verify --tier job` passed at 0f123a9a36d5738ba9a66009adc71c272b194495 on Windows. Neither `verification.json` nor `check-quality` runs this test; only the CI workflow does.
- Missed defect (path:line, class, origin): `tests/j030-reverse-protocol.mjs:268`, a test asserting text of a guide section the initiative removed; introduced by J006.
- Why not caught: the test is CI-only, and the initiative-branch flow runs CI for the first time on the initiative pull request, so six later jobs passed over it.
- Attribution: process (no local check names the CI-only tests a guide change affects).
- Fix and regression, with status: J010, 4df8376e8285dab1b8341e1f144feae64a72fb30; the test passes locally on Windows. CI on the new head pending.

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-16. CI run https://github.com/iseoane/isSWF/actions/runs/49722238986 failed at 2cc0fe9aba013f9b63b37387e1341dbbfdb5a446 on windows-latest, step `node tests/isswf-dispatch.mjs .`: `host-executable-not-found` at tests/isswf-dispatch.mjs:700.
- Candidate SHA that passed and passing review (verdict quoted): 4df8376e8285dab1b8341e1f144feae64a72fb30 at J010 V001 (verdict: pass); the test itself at 34cf715e796a9ae4ea60a17944f981cbf9e65e32, J008 V002 (verdict: pass).
- Local checks on that candidate: `node tests/isswf-dispatch.mjs .` passed on native Windows from Git Bash, which spells the variable `PATH`.
- Missed defect (path:line, class, origin): `tests/isswf-dispatch.mjs:188`, an environment copy holding both `Path` and `PATH`, platform assumption; introduced by the initiative.
- Why not caught: CI uses PowerShell and every local Windows run used Git Bash.
- Attribution: process (Windows evidence came from one shell only).
- Fix and regression, with status: J011, 2e97f3b3ba1eaefb45456a887c15d834b992ede2; the test fails at the base and passes at the fix with the variable spelled `Path`. CI on the new head pending.
