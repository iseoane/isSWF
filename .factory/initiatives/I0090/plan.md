# I0090: Joint retrospective proposals (flow, integrate, verify)

Type: enhancement
Integration: initiative-branch

## Objective and authority

Apply the accepted proposals of `.factory/retrospectives/2026-12-06-i0086-i0081.md`: initiative-branch becomes the default flow (P1), integrate reads job records from the base (P3), and timing-sensitive checks run alone under verify (P4). P2 (Pi worker at high) needs no change. Operator 2026-12-06 ("Ok crea la iniciativa"). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06: P1-P4 accepted; this initiative is the patch before I0077.
- Each job keeps the effect check its proposal names.
- Operator 2026-12-07 ("No dejamos deuda técnica, se arregla"): J002 V005 F15-F17 are fixed in this initiative as J004, before the initiative PR merges.
- Operator 2026-12-06 ("Dale"): start under the initiative-branch flow; starting grants the jobs and their merges after a passing review and green CI.

## J001

- Status: completed
- Objective: New initiatives use the initiative-branch flow by default; the per-job PR flow stays available by an explicit plan line (P1).
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A plan without an `Integration:` line integrates through the initiative branch; a plan can still choose the per-job PR flow; existing completed plans are unaffected
- Coordinator guidance, plan template and en/es operations guides describe the default

### Evidence

- Merged into initiative/I0090 after V001, V002 and V003 pass; job-tier verify PASS at a04f5b780ebd43e45d790b6f3f228cbe8cb88b97

## J002

- Status: completed
- Objective: `isswf-integrate` reads a job's brief, attempt and review records from the base branch, so a job branch needs neither `origin/main` merged in nor a second job-tier stamp (P3).
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A job whose records are only on the base integrates when its code head is stamped and covered; tests include a negative control (records missing on the base)
- en/es operations guides describe where records are read

### Evidence

- V005 pass at 29ff199a (F15-F17 fixed in J004); merged into initiative/I0090 at 2a0790f5 after job verify

## J003

- Status: completed
- Objective: A check marked exclusive in the verification manifest runs alone even under default verify concurrency; `tests/bun-release.mjs` is marked (P4).
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Verify runs an exclusive check with no other check in flight; a test proves it; default-concurrency job-tier verify passes without `--jobs 1`
- en/es development or operations guides describe the flag

### Evidence

- Merged into initiative/I0090 after V001 fail and V002 pass; job-tier verify PASS at b50cefd87bdaddb34225109473fd635657502b45

## J004

- Status: completed
- Objective: The review chain, the misses ledger, verify and the remaining tools judge against the configured base branch (`isswf.baseBranch`) instead of a hard-coded `origin/main`; the `coverage` guide wording is exact (J002 V005 F15, F16, F17).
- Size: S
- Depends on: J002
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- With `isswf.baseBranch` set to another branch, a job branch that merges that base keeps its review chain, and misses, verify, test budgets and review launch use that branch; the default stays `main`; tests cover a configured base and the default
- `docs/en|es/operations.md` describe the default `--base` as the merge base of the head (`--head` or `HEAD`), "no reviewed job" and "its uncovered code commits", and name the configured base wherever the code uses it

### Evidence

- V003 pass at a317e6fc; job verify pass at 7844cdb6
