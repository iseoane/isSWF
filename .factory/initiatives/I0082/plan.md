# I0082: Retrospective as a learning loop

Type: enhancement

## Objective and authority

The retrospective feeds the factory's own improvement instead of producing drafts nobody revisits: this repository holds two retrospective records for more than seventy initiatives. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06 ("ok, hasta la retrospectiva"): retrospective accepted; scope is all feature work since Friday 2026-12-04 (I0084, I0079, I0080, I0085, I0083, I0075, I0082), not only I0082.
- Operator 2026-12-06 ("Te doy una mas"): J001 gets one more correction cycle beyond the brief's two (up to A004).
- Operator 2026-12-05 ("Adelante" to the agreed order): start I0082; jobs run in dependency order without per-job confirmation. Coordinator 2026-12-06: J001 brief r2 fixes the tool design (detect CLI, three kinds, misses.md append).
- Start with mechanical miss detection (J001) and the closed loop (J002).
- The retrospective stays optional; J003 makes the coordinator propose it, not run it.

## J001

- Status: completed
- Objective: A tool detects misses from Git and CI data and records them, instead of relying on the coordinator remembering.
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Detects a red CI run on a reviewed candidate, a revert of a reviewed commit and a commit no review covered
- Writes or proposes the miss block in the job's records, marked as tool-detected
- Tests include a negative control for each kind

### Evidence

- PR #498 merged after V004 pass on 8a5ee51f (V001-V003 corrections, operator extra cycle) and green CI at 7f801ad2; Pi worker nan/deepseek-v4-flash

## J002

- Status: completed
- Objective: Each accepted retrospective proposal keeps the check that shows whether it helped, and the next retrospective reruns it.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Accepted proposals record their effect check
- The retrospective procedure reruns open effect checks and reopens a change when the same kind of miss recurs
- Template and bilingual guides updated

### Evidence

- PR #499 merged after V002 pass on 86c5169a (V001 pass, S1-S4 applied by the coordinator) and green CI at 0dda76da; Pi worker nan/deepseek-v4-flash

## J003

- Status: completed
- Objective: The coordinator proposes a short retrospective when an initiative closes.
- Depends on: None
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator skill proposes it in one line at initiative close
- skipping is recorded
- No retrospective runs without the operator accepting

### Evidence

- PR #497 merged after V002 pass on 7354fb12 (V001 S1 fixed) and green CI; S3 per-feature retrospective wording left for the operator

## J004

- Status: completed
- Objective: A cumulative friction ledger and per-job measures feed the retrospective with repetition data.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- One ledger counts each friction or miss kind with sources
- Per-job measures (correction rounds, estimated vs actual size, check times, uninspected review parts) are aggregated from existing records
- A proposal cites the ledger count that justifies it

### Evidence

- PR #500 merged (9a36b549) after V003 pass on 3e591bb5 (V001 F1 and V002 F5 corrected) and V004 pass on the merge resolution 9131fddb, green CI; friction entries arrive with I0081 J002.
