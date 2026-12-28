# I0142: Three fixes of the retrospective of I0139 and I0140

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-28: P1, P2 and P3 of `.factory/retrospectives/2026-12-28-i0139-i0140.md` in one small job. The operator answered "Ok a todas" to the message that proposed them, to discard P4, and to take I0141 and this job to `main` with green CI and without a release, I0141 first. That starts J001 once I0141 closes.

## J001

- Status: pending
- Size: S (three small changes in tests and one pattern)
- Objective: The review replay, the record check and the CI coverage test stop giving three wrong or missing signals
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when I0141 closes.

### Acceptance

- P1: a RED of the ledger or flow test that fails on an assertion replays as an assertion failure
- P2: a brief that names the command isswf-review-prepare does not need an entry for the skill isswf-review
- P3: a verification row that declares win32 and that no Windows CI job runs is reported, unless a list gives a reason, and the ledger and dispatch guard tests run on Windows

### Evidence

- None.
