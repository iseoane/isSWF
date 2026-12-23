# I0111: Merge risk calibration

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-19: Moved from I0108 J017 so that I0108 can close with its integration (operator: "el J017 quizás debería pasar a otra iniciativa para poder cerrar esta con la integración"). It needs the merge risk scoring and observe mode of I0108 J013-J016 on `main` and data from jobs integrated in observe mode afterwards. The billed eval-builder was allowed for it on 2026-12-18 (I0108 Decisions). This records the initiative; it starts no job.
- 2026-12-22: The operator's start of 2026-12-21 ("coordinador 122 y luego la 111, y finalizamos con retro de ambas ¿ok? tienes todo aprobado para las 3 acciones.") lifts the postponement of 2026-12-19 and starts J001. Jobs of I0113 to I0122 have been integrated in observe mode with a graded merge risk since then. No billed call is used.
- Operator 2026-12-21: retrospective accepted. It runs jointly with the I0122 retrospective ("finalizamos con retro de ambas").

## J001

- Status: completed
- Size: S, measurement over existing records, no model calls by default
- Objective: Measure whether the reviewed merge risk levels would have flagged the recorded misses, to decide when to move the merge risk gate (I0108 J016) from observe to enforce
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A report over the initiatives integrated in observe mode compares each job's level with `isswf-misses` (CI failures on reviewed candidates, reverts); it states the misses a low level let through and recommends enforce or more observation; any use of Claude Code's eval-builder or other billed calls needs the operator's separate approval.

### Evidence

- [report.md](jobs/J001/report.md): 0 misses in 11 `low` jobs, 2 in 20 `medium`, 1 in 4 `high`; it recommends staying in observe. Read-only over existing records, so no review, pull request or CI run applies; no billed call.
- Close verification at a0c782a5: the first run failed `check-quality`, because `tests/isswf-review-prepare.mjs` took 81 % of its timeout (limit 80 %). The second run, with no other command of the coordinator running, passed 91 of 91 at 77 %. No code changed between them.
