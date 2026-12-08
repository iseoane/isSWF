# I0093: Mechanical checks for attempt changed paths and record timestamps

Type: enhancement

Integration: per-job-pr

## Objective and authority

Apply the two I0092 plan proposals: guard the "Changed paths" label of attempt records (I0092 J002 V004 F11) and stop hand-written record timestamps from going unchecked (I0092 J003 V002). Operator 2026-12-08 ("Las dos propuestas"): starting grants the jobs and their merges after a passing review and green CI.

## Decisions

- Both checks apply only to records new in the change (`newRecord`), so existing records with a variant label or a late timestamp stay valid.

## J001

- Status: in-progress
- Size: S
- Objective: A new attempt record whose "Changed paths" field is missing or carries a variant label is refused by isswf-record-check, so the changed-path comparison can never be switched off silently.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Worker attempt A001.

### Acceptance

- A new attempt with `- Changed paths (complete):` or without the field gets a violation naming the template label; a new attempt with `- Changed paths:` behaves as today; existing records are unaffected; tests cover the three cases.

### Evidence

- None.

## J002

- Status: pending
- Size: S
- Objective: A new attempt or review record whose report or review timestamp lies in the future when checked is refused, and isswf-record-new fills the timestamp when it creates a record.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-record-check refuses a new record whose "Report timestamp and timezone" or "Review timestamp" is later than the check time plus a small stated tolerance; an unparsable value in a new record is refused; existing records are unaffected; isswf-record-new writes the creation time in UTC; tests cover these cases on Linux and Windows CI.

### Evidence

- None.

## Proposals
