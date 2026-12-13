# I0099: I0098 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator accepted I0098 retrospective P1-P3 ("Ok"): J001 = P1, J002 = P2, J003 = P3; per-job-pr merges; no release.

## J001

- Status: pending
- Size: XS
- Objective: isswf-pi-launch gives the worker a longer timeout than the reviewer
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- A worker launch uses a timeout long enough for an S job (or one per role), the reviewer limit is unchanged, and a test covers the per-role value.

### Evidence

- None.

## J002

- Status: pending
- Size: XS
- Objective: The record check refuses a record whose ID does not match its path
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- An attempt or review record whose Job ID and record ID differ from its initiative, job and file name is refused at commit, covered by a test.

### Evidence

- None.

## J003

- Status: pending
- Size: XS
- Objective: The coordinator records an inline route in the brief before implementing a job itself
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- The coordinator skill says to write a coordinator-inline route into the brief before implementing, in one canonical place.

### Evidence

- None.
