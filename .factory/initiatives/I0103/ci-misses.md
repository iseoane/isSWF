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
