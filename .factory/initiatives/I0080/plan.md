# I0080: Coordinator backbone with per-stage references

Type: enhancement

## Objective and authority

Split `.agents/skills/isswf-coordinator/SKILL.md` (about 7,800 words, loaded whole on every activation) into a short backbone and per-stage references loaded on demand. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

- confirmed by operator 2026-12-03: starting an initiative grants all its jobs; the coordinator must not ask per job ("Una iniciativa y no un Job concreto deberías seguir con los jobs sin parar a pedirme permiso"). J003 adds the rule after the split.
- The backbone keeps the stage sequence, authorization boundaries and pre-dispatch refusal conditions; they must always apply.
- Risk: a rule moved to a reference a stage never opens stops applying; J001 maps every rule before anything moves.

## J001

- Status: pending
- Objective: A design maps every coordinator rule to the backbone or one stage reference and measures words loaded per activation.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Start J001 on the operator's go.

### Acceptance

- Every section and rule of SKILL.md is assigned to the backbone or a named stage reference, with always-applicable rules kept in the backbone
- Before/after words per activation are estimated
- The operator approves the map before J002

### Evidence

- None.

## J002

- Status: pending
- Objective: The coordinator skill is split as the approved J001 map says, with no rule lost.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Start J002 on the operator's go.

### Acceptance

- SKILL.md holds the backbone and links each stage reference
- A check fails if a rule text from the old skill is missing from the backbone and references (or recorded as intentionally removed)
- Pi and Claude Code load the skill and references through their native interfaces on Linux and Windows

### Evidence

- None.

## J003

- Status: pending
- Size: S
- Objective: An operator start that names an initiative grants all its jobs: the coordinator runs them in dependency order, through brief, dispatch, review, corrections and PR, without asking per job; a start that names one job grants only that job.
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: After J002, add the rule to the backbone or the stage reference that owns authorization.

### Acceptance

- The coordinator's authorization rules distinguish an initiative start from a job start, and say that an initiative start continues job after job without per-job confirmation.
- The rule lists the only stops inside a started initiative: product decisions, blockers, paths REVIEW.md marks as needing a person, and merges the operator keeps.
- The rule is stated once in the shared methodology so Pi and Claude Code apply it; the EN and ES guides that describe starting work match it.

### Evidence

- None.
