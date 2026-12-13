# I0099: I0098 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator accepted I0098 retrospective P1-P3 ("Ok"): J001 = P1, J002 = P2, J003 = P3; per-job-pr merges; no release.
- 2026-12-13: operator started the initiative (`/isswf:isswf-coordinator I0099`): grants J001-J003 under the initiative-start rule. All three are XS, so the coordinator implements each inline (dispatch.md "Write a change yourself") and records that route in each brief; reviews run on the `pi` reviewer selection through `tools/isswf-pi-launch.mjs`.
- Operator 2026-12-13: retrospective accepted. Record: `.factory/retrospectives/2026-12-13-i0099.md`.

## J001

- Status: completed
- Size: XS
- Objective: isswf-pi-launch gives the worker a longer timeout than the reviewer
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A worker launch uses a timeout long enough for an S job (or one per role), the reviewer limit is unchanged, and a test covers the per-role value.

### Evidence

- CI success at exact head 436ed512 (isswf-ci-state); V002 pass

## J002

- Status: completed
- Size: XS
- Objective: The record check refuses a record whose ID does not match its path
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- An attempt or review record whose Job ID and record ID differ from its initiative, job and file name is refused at commit, covered by a test.

### Evidence

- Review: V003 pass (Pi reviewer); merged PR #54 (https://github.com/iseoane/isSWF/pull/54, merge 94aa6e32); CI success at exact head 0bd3ec682f1d395ec8232536327587c25cec9ca3 (https://github.com/iseoane/isSWF/actions/runs/49138496505).

## J003

- Status: completed
- Size: XS
- Objective: The coordinator records an inline route in the brief before implementing a job itself
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator skill says to write a coordinator-inline route into the brief before implementing, in one canonical place.

### Evidence

- CI success at exact head 818ff41c (isswf-ci-state); V001 pass, V002 merge review pass
