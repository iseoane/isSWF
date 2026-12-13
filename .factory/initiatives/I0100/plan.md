# I0100: I0099 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator accepted I0099 retrospective P1-P4 and asked for one initiative and to start it ("ok crea 1 iniciativa para todo y adelante!"): J001 = P1, J002 = P2, J003 = P3, J004 = P4; grants J001-J004 under the initiative-start rule; per-job-pr merges; no release.
- 2026-12-13: J001 and J003 are XS, so the coordinator implements them inline (dispatch.md "Write a change yourself") and records that route in their briefs. J002 and J004 are S and go to the `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs`. Reviews run on the `pi` reviewer selection.
- 2026-12-13: J004 keeps Pi launch traces local, not in Git: under the Git common directory (as verification stamps are), keyed by the Pi session ID the `Run:` line already names, so the record format does not change and no prompt or tool output is committed.

## J001

- Status: in-progress
- Size: XS
- Objective: This repository's integration gate runs in enforce mode
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Coordinator implements inline, then review round 1.

### Acceptance

- `.factory/project-setup.md` says `- Integration gate: enforce`, and the operations guide (EN/ES) no longer says this repository stays on `observe`; a push of a branch with an unreviewed or unstamped commit is then refused locally.

### Evidence

- None.

## J002

- Status: in-progress
- Size: S
- Objective: isswf-misses detect does not report a CI failure that ran before the candidate's review existed
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Worker implements, then review round 1.

### Acceptance

- A failed CI run that started before the commit adding the passing review of its head is not proposed as a `ci-only` miss; a failed run after that review still is; covered by tests.

### Evidence

- None.

## J003

- Status: in-progress
- Size: XS
- Objective: A job that adds a check over existing formats runs it over the existing files before the first review
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Coordinator implements inline, then review round 1.

### Acceptance

- The worker profile or the coordinator's dispatch reference says, once, that a change adding a check or parser over existing records, documents or configuration reports its run over every existing file of that kind in its attempt record before review.

### Evidence

- None.

## J004

- Status: in-progress
- Size: S
- Objective: The pane's Agents tab shows the reads, model and tokens of Pi launches
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: Worker implements, then review round 1.

### Acceptance

- `isswf-pi-launch` keeps a copy of each launch's trace under the Git common directory keyed by the Pi session ID, and `resolveRunUsage` resolves a `pi session=<id>` run from it (reads, model, tokens, finished), on Linux and Windows paths; a missing trace stays `no-transcript`; covered by tests.

### Evidence

- None.
