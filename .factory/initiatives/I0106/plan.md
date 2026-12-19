# I0106: Retrospective I0103-I0105 proposals P12-P14

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-18: Asked, after the I0103-I0105 retrospective, for a decision on P12-P14 and the next initiatives. Operator 2026-12-18: "Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas". P12-P14 of `.factory/retrospectives/2026-12-18-i0103-i0105.md` become J001-J003; this starts every job of I0106. J002 changes integration code (MEDIUM risk).
- Coordinator 2026-12-18: retrospective skipped at close (no answer).

## J001

- Status: completed
- Size: S
- Objective: Every CI host-test step has a local check row
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tests/verification-ci-coverage.mjs` also reads the workflow's `claude plugin test` steps and reports one that has no manifest row or written exemption; `.factory/verification.json` gets a row for that command whose platforms say where it runs locally and that Windows is covered by CI. Tests without model calls.

### Evidence

- V001 pass at 1e403438; job tier exit 0 in 26 s

## J002

- Status: completed
- Size: M
- Objective: Merging a job into the initiative branch refuses a disallowed identity
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-integrate job` runs the identity check of `tools/check-identities.mjs` with `.github/allowed-identities.json` over the commits it would add to the initiative branch, and refuses with the offending commits and emails before merging; an allowed range merges as before. Tests without model calls on Linux and Windows path forms; en/es operations guide.

### Evidence

- V003 pass at f3b6e860 (V001 F1-F3 fixed in A002; V002 inconclusive only on an unobserved test, coordinator ran it and replayed RED/GREEN); job tier exit 0 in 177 s; initiative tier exit 0 in 319 s at b0a249f1; PR #75 CI green, merged 4082b9df; close verification exit 0 in 213 s

## J003

- Status: completed
- Size: S
- Objective: A review record whose base breaks the job's review chain is refused
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tools/isswf-record-check.mjs` refuses a review record of a job that already has a review when its base is not the job's latest reviewed candidate and no `--since` narrows it, not only after an inconclusive review; the J017 V004 case (a1504d75^) is refused and the V005 case accepted. Tests without model calls.

### Evidence

- V001 pass at cb1d05f0; job tier found a stale parity expectation, fixed by the coordinator (A002); V002 pass at 9f45605f; job tier exit 0 in 97 s at 406d39c4
