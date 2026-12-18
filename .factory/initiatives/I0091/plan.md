# I0091: Retrospective 2026-12-07 proposals (CI, stale base, Pi identity, record IDs)

Type: enhancement

Integration: initiative-branch

## Objective and authority

Apply the proposals of `.factory/retrospectives/2026-12-07-i0076.md` (P1-P4) and the I0076 plan proposal on hyphenated finding IDs. Operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1"), within the agreed order "approved improvements before the patch release": accepting them starts this initiative under the initiative-branch flow; starting grants the jobs and their merges after a passing review and green CI.

## Decisions

- Each job keeps the effect check its proposal names in the retrospective.
- Unrequested items found during development go to `## Proposals` and are proposed at close.

## J001

- Status: completed
- Size: S
- Objective: A pull request that changes generated diagram outputs or their sources runs the generated-diagram checks, even on the documentation-only CI path (P1).
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A PR changing docs/**/*.svg, docs/**/*.html or docs/diagrams/** runs first-session and workflow-flow in CI; the en/es development guide describes it.

### Evidence

- V001 pass at 0b52d7bc; job verify 9/9 at 0b52d7bc

## J002

- Status: completed
- Size: S
- Objective: A job branch never lacks main commits its initiative branch lacks: the coordinator syncs main into the initiative branch before cutting a job branch, and isswf-integrate's not-covered refusal names a base-branch commit and that step (P2).
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A not-covered commit already on the base branch is reported as such with the sync step; a test covers it; the coordinator guidance names the sync before a job branch.

### Evidence

- V002 pass at dbcd0e74 (V001 inconclusive, F1-F3 fixed); job verify 31/31 at dbcd0e74

## J003

- Status: completed
- Size: S
- Objective: claude plugin test runs in CI, or the reason it cannot is recorded in the development guide (P3).
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- CI fails on a broken hook test, or the en/es development guide records why claude plugin test cannot run in CI and the local check that replaces it.

### Evidence

- V004 pass at 93e8d792 (after V001 inconclusive, V002, V003 pass); job verify pass; negative control exits 1 on a broken hook assertion; PR #515 CI ran claude plugin test 83 pass, 0 fail on Linux and Windows; close verification 47 passed at 4162c38c

## J004

- Status: completed
- Size: S
- Objective: isswf-pi-launch records the Pi session id and isswf-record-new fills the attempt's launch identity from it (P4).
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A Pi attempt created after a launch carries its sessionId with no manual step; tests cover launch and record creation on Linux and Windows paths.

### Evidence

- V003 pass at 1d20a156 (V001 fail, V002 pass with S1 fixed); job verify 31/31 at 1d20a156

## J005

- Status: completed
- Size: XS
- Objective: The record check accepts reviewer finding IDs with a hyphen, such as R3-1, in Finding resolutions (I0076 proposal).
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A resolution naming R3-1 passes the record check; a test covers it.

### Evidence

- V002 pass at 223395bb; job verify 30/30 at 223395bb

## Proposals

- Read the Claude Code release notes from 2.1.299 to 2.1.311 for the `tooling/host-tests` lock bump of J003 (V001 F3 known-limit); the dev-only host checks pass at 2.1.311. Discarded 2026-12-18 by the operator in I0108 (host checks cover it; the lock moved on).
