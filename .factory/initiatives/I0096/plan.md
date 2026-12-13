# I0096: I0094 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator started the initiative ("Ok") with J001 (I0094 retrospective P3) and J002 (I0094 J008 V001 F2); merges follow the I0094 per-job-pr flow; no release.

- 2026-12-13: J002 V002 F2: the coordinator includes the test-data string in `tests/isswf-handoff-coverage.mjs` (fixture path renamed to a non-existent file) in J002's scope; it was the source of the false covers chain V001 F1 found.

- 2026-12-13: after inconclusive third rounds with no open findings, the operator chose an extra review round (round 4, over budget) for J001 and J002 ("Revisión extra"): J001 delta f638fa6f..72f97108 (spawn budget), J002 full range 6760b0cc..d9339f5f so the review chain covers 93e9220a.

- Operator 2026-12-13: retrospective accepted, `.factory/retrospectives/2026-12-13-i0096.md`.

## J001

- Status: completed
- Size: S (one tool)
- Objective: isswf-record-new review-from accepts a relative report path and SHA lines written in backticks
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- review-from with a relative --report path resolves it against the working directory and records the review; Base and Candidate SHA lines in backticks are accepted as the bare SHA; tests cover both; operations guides en/es updated if they describe the inputs. Source: I0094 retrospective P3 (operator 2026-12-13).

### Evidence

- PR #41 merged at 4925efc6; reviews V001-V004 in jobs/J001 (V003, V004 inconclusive with no findings; the Windows drive-relative path is source-traced only).

## J002

- Status: completed
- Size: XS (manifest entries)
- Objective: Job-tier verification runs the handoff coverage tests when the handoff core changes
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A diff changing tools/isswf-handoff-core.mjs or tools/isswf-handoff-coverage-core.mjs selects tests/isswf-handoff-coverage*.mjs in isswf-verify --tier job; manifest checks pass. Source: I0094 J008 V001 F2 (operator 2026-12-13).

### Evidence

- PR #40 merged at cf7b4949; reviews V001-V004 in jobs/J002 (V004 inconclusive only on whitespace evidence, closed by git diff --check exit 0).
