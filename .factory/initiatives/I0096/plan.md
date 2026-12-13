# I0096: I0094 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator started the initiative ("Ok") with J001 (I0094 retrospective P3) and J002 (I0094 J008 V001 F2); merges follow the I0094 per-job-pr flow; no release.

- 2026-12-13: J002 V002 F2: the coordinator includes the test-data string in `tests/isswf-handoff-coverage.mjs` (fixture path renamed to a non-existent file) in J002's scope; it was the source of the false covers chain V001 F1 found.

## J001

- Status: in-progress
- Size: S (one tool)
- Objective: isswf-record-new review-from accepts a relative report path and SHA lines written in backticks
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- review-from with a relative --report path resolves it against the working directory and records the review; Base and Candidate SHA lines in backticks are accepted as the bare SHA; tests cover both; operations guides en/es updated if they describe the inputs. Source: I0094 retrospective P3 (operator 2026-12-13).

### Evidence

- None.

## J002

- Status: in-progress
- Size: XS (manifest entries)
- Objective: Job-tier verification runs the handoff coverage tests when the handoff core changes
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- A diff changing tools/isswf-handoff-core.mjs or tools/isswf-handoff-coverage-core.mjs selects tests/isswf-handoff-coverage*.mjs in isswf-verify --tier job; manifest checks pass. Source: I0094 J008 V001 F2 (operator 2026-12-13).

### Evidence

- None.
