# I0080: Coordinator backbone with per-stage references

Type: enhancement

## Objective and authority

Split `.agents/skills/isswf-coordinator/SKILL.md` (about 7,800 words, loaded whole on every activation) into a short backbone and per-stage references loaded on demand. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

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
