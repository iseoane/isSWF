# I0084: Fewer CI runs: one PR per initiative and no CI for docs-only changes, measured

Type: enhancement

## Decisions

- Operator start 2026-12-04, first priority because it speeds up the rest: "debemos poner el I0084 lo primero para continuar ya que acelerará el resto". The start grants all jobs and their merges after a passing review and green CI.
- Operator 2026-12-05: J003 is opt-in per initiative. The default flow stays; an opted-in initiative merges reviewed jobs into its own branch after a job-tier isswf-verify stamp, and CI must pass on the initiative PR to main. REVIEW.md gets one sentence and the integrate gate changes to match.
- Operator 2026-12-05: I0080 is the first initiative run under the initiative-branch flow (opted in after J003 and J005 merge) and is the J004 measurement sample; it is not started before the operator returns from I0079 J001 on Windows.

## J001

- Status: completed
- Size: S
- Objective: Baseline: measure CI runs, runner minutes and wall time per job and per initiative over the last initiatives (I0070-I0079) from GitHub Actions history.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- A table per initiative with PRs, CI runs, runner minutes and wall-clock CI wait, with the method to reproduce it.

### Evidence

- Baseline in jobs/J001/baseline.md: 400 runs / 1852 wall min in 3 weeks; 159 merged PRs, ~2.5 runs per merge; 43 % of time is post-merge main runs.

## J002

- Status: completed
- Size: S
- Objective: Pull requests that change only documentation or initiative records skip the Quality workflow, with a required-check-safe mechanism.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Worker running on brief-r1.

### Acceptance

- A docs/records-only PR does not run the full checks and can still merge; any code change still runs them.

### Evidence

- Merged PR #481 (85086a24) after V003 pass and green CI on d8eb70c0; classify ran, docs-only answered false for this code PR so all heavy jobs ran. V002-F9 fixed in PR #482.
- Live docs-only check: PR #482 (V002-F9 pointer fix) ran Classify (docs_only=true) and Documentation checks only, Portable and Package skipped, about 12 s; isswf-ci-state read success on head 6872887a; merged.

## J003

- Status: completed
- Size: M
- Objective: Jobs of an initiative integrate into an initiative branch after review, without a PR or CI each; CI runs once on the initiative's PR to main, and the coordinator and integrate tool support it.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A reviewed job merges into the initiative branch with focused checks only; main receives one PR per initiative whose CI must pass.
- Docs (EN/ES) and the coordinator skill describe the flow; Linux and Windows, Pi and Claude are considered.

### Evidence

- PR #484 merged (d8200795) after V003 pass and green CI at a5828caf. Opt-in via plan line Integration: initiative-branch; CI misses on the initiative PR go to <initiative>/ci-misses.md (J004 must count them, V003 F12). Known limit: post-close edits on main to an opted-in job's records conflict with the initiative PR (fails safe).

## J004

- Status: completed
- Size: S
- Objective: Measure the new flow against the J001 baseline on the next initiatives and recommend keeping, adjusting or reverting it.
- Depends on: J002, J003, J005
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- Same metrics as J001 for at least one initiative under the new flow, plus late-failure cost (CI failures found only at the initiative PR), and a recommendation for the operator.

### Evidence

- jobs/J004/measurement.md: I0080 used 11 CI runs / 59 wall min versus about 20 runs / 108 min estimated per-job; one late failure at the initiative PR (coverage tooling, fixed by I0080 J008/J009). Recommendation: keep the opt-in flow, document the main-merge resolution job, measure more before making it default.

## J005

- Status: completed
- Size: S (docs and skill)
- Objective: Describe the opt-in initiative-branch flow: one REVIEW.md sentence (operator-approved 2026-12-05), the coordinator skill, and the EN/ES operations and development guides.
- Depends on: J003
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- REVIEW.md, the coordinator skill and the EN/ES guides describe the opt-in flow and the unchanged default; check-docs passes.

### Evidence

- PR #486 merged (0d86a670) after V003 pass on 71a6a5ed and green CI at 0842e022.
