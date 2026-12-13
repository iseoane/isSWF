# Misses


- Kind: ci-only
- Observer and evidence: tool-detected (isswf-misses) CI run https://github.com/iseoane/isSWF/actions/runs/49128265138 concluded failure at reviewed candidate 9c199e06a1d4e43b06610a564bed98d0b617655a
- Candidate SHA that passed and passing review (verdict quoted): 9c199e06a1d4e43b06610a564bed98d0b617655a at V002 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` passed at 9c199e06a1d4e43b06610a564bed98d0b617655a (A002); `isswf-handoff coverage` locally reported the same `unreviewed-commits` before the push.
- Missed defect (path:line, class, origin): none. The failing check was `tools/isswf-handoff.mjs coverage`: the merge commit was not yet covered, because V002 was written after the push.
- Why not caught: not a defect that escaped review. The coordinator pushed the merge before its review existed; the coverage gate refused it as designed. Recorded late, 2026-12-13, by the coordinator during the retrospective.
- Attribution: none (gate worked; coordinator pushed before coverage was satisfied).
- Fix and regression, with status: V002 reviewed the merge; CI passed at the next head 818ff41c307d889f6312f7ffde90528899d2fda5. No code fix needed.
