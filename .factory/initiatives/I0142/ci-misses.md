# I0142 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-28; CI run 52302347073 of the branch `ci/i0142-j002` at 9679184864f5ab0a6376cea424f25812cfbea911 failed on Windows in `node tests/isswf-director-mailbox.mjs .`: two hooks at once both handed over one message
- Candidate SHA that passed and passing review (verdict quoted): 064e659dc4ad421172f43f976c70fdeb990c601b at J002 V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` on Linux
- Missed defect (path:line, class, origin): tools/isswf-director-mailbox-core.mjs:71, a rename used as an exclusive claim; two renames of one file to the same name can both succeed on Windows. Origin I0128 J001, not J002
- Why not caught: no Windows job ran that test before I0142 J001, and the review of I0128 took the rename as a claim
- Attribution: a gap of the Windows CI, which J001 closes. The coordinator also merged J002 into the initiative branch before it read that result
- Fix and regression, with status: J003 claims by exclusive creation. Its test hands over 400 messages with two deliveries each, and its control counted 399 of 400 double renames on Windows (run 52361318043)
