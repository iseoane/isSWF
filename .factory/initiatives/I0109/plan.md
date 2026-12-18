# I0109: Merge risk assessed by the reviewer

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-18: During the I0108 workflow review (stage 5, integration) the coordinator observed that the LOW/MEDIUM/HIGH risk that decides whether a job merges under the standing permission is the coordinator's own unrecorded judgment, and proposed a check (I0108 J013). Operator: "lo del juicio lo tratare a futuro". The operator then asked to evaluate Warp's merge-risk page (https://www.warp.dev/merge-risk and its skill warpdotdev/common-skills `.agents/skills/merge-risk/SKILL.md`: Alignment, Impact x2, Verification x2, Rollback cost x1.5, Error detection; weighted mean, low < 1.5, medium < 2.25, high >= 2.25), the Claude Ship post (https://claude.dev/blog/the-work-after-you-open-a-pr/: Claude Approvals path rules, strictest rule wins, no-override human paths, observe before enforce) and Claude Code's eval-builder. Coordinator recommendation: the independent reviewer scores merge risk with an adapted rubric, mechanical floors from machine-readable person-only paths cannot be lowered, `isswf-integrate` reads the risk from the review record, observe mode first; Claude Approvals, /ship and /steward stay outside the factory (Claude-only, cloud, billed, no Windows watch). Operator: "añadelo como inicitiva no?". This records the initiative; it starts no job.
- Reserved: `REVIEW.md` and grant or authority code are operator-reserved changes; J001 and J004 touch them and need the operator's approval at integration even under an initiative start.

## J001

- Status: pending
- Size: S, one machine-readable list and its reader
- Objective: The paths that always need a person are a machine-readable glob list that tools can match a diff against
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- `REVIEW.md` "Always needs a person" carries (or points to) a glob list a shared core reads; a function returns which changed paths match; Linux and Windows path forms; the prose list and the globs cannot drift (a test compares them); en/es docs; focused tests.

## J002

- Status: pending
- Size: M, reviewer methodology, review template and record-check
- Objective: The independent reviewer records a Merge risk section with an adapted rubric and an overall low, medium or high level
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- review.md and the review template add Merge risk: Impact, Verification, Rollback cost and Alignment graded with evidence (Error detection where the project has runtime telemetry, otherwise N/A), the weighting and thresholds stated once, an overall level; record-check refuses a review record without a filled level; existing records are not rewritten; en/es docs; focused tests.

## J003

- Status: pending
- Size: S, facts in the review handoff
- Objective: The review handoff states the mechanical risk floors, so the reviewer cannot score below them
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- `isswf-review-prepare` adds floors to the handoff: a person-only path touched makes the level high; a guard, authority, persisted-key or state-directory change makes Rollback cost at least medium; a missing stamp or a brief-named check without a result makes Verification poor; record-check refuses a review whose level is below its handoff floor; focused tests.

## J004

- Status: pending
- Size: M, integration gate change with an observe mode
- Objective: `isswf-integrate` takes the merge risk from the job's last review record instead of the coordinator's judgment, observing first
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A `- Merge risk gate: off|observe|enforce` setup line (missing means observe); in observe the command reports the reviewed level and integrates as today; in enforce it refuses a job whose level is not low unless the plan's `## Decisions` records the operator's decision for that job; the level lands in the job's plan evidence; en/es operations docs; focused tests on Linux and Windows paths.

## J005

- Status: pending
- Size: S, measurement over existing records, no model calls by default
- Objective: Measure whether the reviewed risk levels would have flagged the recorded misses, to decide when to move J004 from observe to enforce
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A report over the initiatives integrated in observe mode compares each job's level with `isswf-misses` (CI failures on reviewed candidates, reverts); it states the misses a low level let through and recommends enforce or more observation; any use of Claude Code's eval-builder or other billed calls needs the operator's separate approval.
