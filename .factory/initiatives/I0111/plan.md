# I0111: Merge risk calibration

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-19: Moved from I0108 J017 so that I0108 can close with its integration (operator: "el J017 quizás debería pasar a otra iniciativa para poder cerrar esta con la integración"). It needs the merge risk scoring and observe mode of I0108 J013-J016 on `main` and data from jobs integrated in observe mode afterwards. The billed eval-builder was allowed for it on 2026-12-18 (I0108 Decisions). This records the initiative; it starts no job.

## J001

- Status: pending
- Size: S, measurement over existing records, no model calls by default
- Objective: Measure whether the reviewed merge risk levels would have flagged the recorded misses, to decide when to move the merge risk gate (I0108 J016) from observe to enforce
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Postponed (operator 2026-12-19) until jobs have been integrated in observe mode with graded merge risk.

### Acceptance

- A report over the initiatives integrated in observe mode compares each job's level with `isswf-misses` (CI failures on reviewed candidates, reverts); it states the misses a low level let through and recommends enforce or more observation; any use of Claude Code's eval-builder or other billed calls needs the operator's separate approval.

### Evidence

- None.
