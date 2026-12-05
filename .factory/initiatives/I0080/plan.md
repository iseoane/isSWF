# I0080: Coordinator backbone with per-stage references

Type: enhancement
Integration: initiative-branch

## Objective and authority

Split `.agents/skills/isswf-coordinator/SKILL.md` (about 7,800 words, loaded whole on every activation) into a short backbone and per-stage references loaded on demand. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

- Coordinator 2026-12-06 (within the I0080 start, as J007): add J008 to fix review coverage ignoring jobs whose records are already on main, which fails CI on the initiative PR #493; J008 goes to main through its own PR.
- Operator 2026-12-05 (option 1): add J007 to fix the plan commit guard treating merge-carried records as new (J004 V003 F9), which blocks merging origin/main into i0080-j003; J007 goes to main through its own PR because the guard runs from main.
- Operator 2026-12-05: start I0080 ("adelante, coordinador te dejo al mando"), parallel batches allowed; first initiative under the opt-in initiative-branch flow and the I0084 J004 sample.
- confirmed by operator 2026-12-03: starting an initiative grants all its jobs; the coordinator must not ask per job ("Una iniciativa y no un Job concreto deberías seguir con los jobs sin parar a pedirme permiso"). J003 adds the rule after the split.
- The backbone keeps the stage sequence, authorization boundaries and pre-dispatch refusal conditions; they must always apply.
- Risk: a rule moved to a reference a stage never opens stops applying; J001 maps every rule before anything moves.
- Operator 2026-12-05 approved the J001 design map as proposed ("Así, veamos cómo funciona y si a futuro necesita algo"): eight stage references (review renamed review-dispatch), no report reference, trigger table and version advisory in the backbone.
- Coordinator 2026-12-05 (J005, V001): the accepted gap between a correction candidate and its review candidate is any initiative-record commit plus clean merges of `origin/main`, wider than "that job's records" in the J005 objective and acceptance 2. Reason: no code can enter unreviewed (main commits were gated on main, and a merge's own changes or conflicts are refused). The docs state this rule.

## J001

- Status: completed
- Objective: A design maps every coordinator rule to the backbone or one stage reference and measures words loaded per activation.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Every section and rule of SKILL.md is assigned to the backbone or a named stage reference, with always-applicable rules kept in the backbone
- Before/after words per activation are estimated
- The operator approves the map before J002

### Evidence

- [design-map.md](jobs/J001/design-map.md) (planner run aa7a2cb37a69e9940, commit ae1ee107); operator approval 2026-12-05 (Decisions).

## J002

- Status: completed
- Objective: The coordinator skill is split as the approved J001 map says, with no rule lost.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- SKILL.md holds the backbone and links each stage reference
- A check fails if a rule text from the old skill is missing from the backbone and references (or recorded as intentionally removed)
- Pi and Claude Code load the skill and references through their native interfaces on Linux and Windows

### Evidence

- V002 pass on f9b4c205 (A002 fixed V001 F1-F4); job-tier stamp at f9b4c205; F5-F7 known limits folded into J003

## J003

- Status: completed
- Size: S
- Objective: An operator start that names an initiative grants all its jobs: the coordinator runs them in dependency order, through brief, dispatch, review, corrections and PR, without asking per job; a start that names one job grants only that job.
- Depends on: J002
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator's authorization rules distinguish an initiative start from a job start, and say that an initiative start continues job after job without per-job confirmation.
- The rule lists the only stops inside a started initiative: product decisions, blockers, paths REVIEW.md marks as needing a person, and merges the operator keeps.
- The rule is stated once in the shared methodology so Pi and Claude Code apply it; the EN and ES guides that describe starting work match it.

### Evidence

- Integrated through initiative PR #493 (08aa3932) after V002 pass on 93f46e9a and green CI.

## J004

- Status: completed
- Size: S
- Objective: The integration gate recognizes a recorded passing review that covers the pushed commits and the job-tier verification of the reviewed candidate, so pushes after a review are not flagged as unreviewed or unstamped.
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A push of a branch whose candidate passed a recorded review, followed only by job-record commits, produces no unreviewed-commit or missing-stamp warning.
- Commits not covered by any recorded review are still flagged; Linux and Windows paths and both hosts are considered.

### Evidence

- V003 pass on merge dc747931 (V002 pass on 3a1edacf); job-tier stamp at dc747931; F4 known-limit; F9 guard second-parent records follow-up

## J005

- Status: completed
- Size: S
- Objective: Record check accepts a correction attempt whose Candidate commit SHA is an ancestor of the review candidate when the commits between them change only that job's records, so the coordinator no longer hand-copies the record-inclusive SHA.
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- review-candidate-mismatch is not reported when only job records changed between the attempt's candidate and the review candidate.
- It is still reported when any non-record path changed in between.

### Evidence

- V002 pass on A002 980ef04f; job-tier stamp at 980ef04f; F5 not-material

## J006

- Status: completed
- Size: S
- Objective: The verification commit guard refuses a commit that leaves any derivedFrom hash in .factory/verification.json stale against its source file.
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Changing a derivedFrom source without refreshing its hash is refused with a named diagnostic; a refreshed hash passes.
- Recurrence evidence (I0071 J005, I0079 J002) is cited in the brief.

### Evidence

- V003 pass on A003 9f55df09; job-tier stamp at 9f55df09; F4-F6 known limits (F5: indexed source missing from working tree fails open)

## J007

- Status: completed
- Size: S
- Objective: The plan commit guard judges a record a merge parent already carries, unchanged, as not new, so merging origin/main into a job branch is not refused for records main accepted.
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A merge commit that brings reviewed records unchanged from the other parent passes the guard; an edited record is still judged; non-merge commits are unchanged.

### Evidence

- PR #492 merged (f7d25303) after V003 pass on f609dcf1 and green CI at 69882c99; Pi worker nan/deepseek-v4-flash. Known limit: only the first MERGE_HEAD parent is checked; a record from a later octopus parent is still judged (fails closed).

## J008

- Status: completed
- Size: S
- Objective: Review coverage counts the reviews of every job of a touched initiative, so a job closed on main before the initiative PR still covers the code it reviewed on the initiative branch.
- Depends on: None
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-handoff coverage` on the I0080 initiative head against main reports no J002, J004 or J006 commit; a commit outside every review range is still reported.

### Evidence

- PR #494 merged (40b9254e) after V002 pass on f40f38ec (V001 F1 stale skill/CLI descriptions fixed by the coordinator) and green CI at b1c72509; Pi worker nan/deepseek-v4-flash.

## J009

- Status: completed
- Size: XS
- Objective: The merge of origin/main into initiative/I0080 carries J008 onto the initiative-side refactor of the coverage core without changing either side's behavior.
- Depends on: J008
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-handoff coverage` on the initiative head reports no uncovered commit, and the coverage tests pass.

### Evidence

- V001 pass on 64dc48e2; integrated through PR #493 (08aa3932), green CI.
