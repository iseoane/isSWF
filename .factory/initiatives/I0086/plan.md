# I0086: Retrospective 2026-12-06 proposals

Type: enhancement

## Objective and authority

Apply the proposals of `.factory/retrospectives/2026-12-06-session-close.md`, all accepted by the operator on 2026-12-06 ("admitamos XS" for P3, "acepto todos" for P1, P2, P4 and P5). Each job keeps the effect check its proposal names.

## Decisions

- Coordinator 2026-12-06: retrospective skipped at close (no answer); proposed to run jointly with I0081 for the default-flow comparison.
- Operator 2026-12-06: merged and closed by the coordinator on the operator's request; retrospective proposed at initiative close, V002 suggestions corrected at session close.

- Operator 2026-12-06 ("acepto todos"): all proposals accepted; starting this initiative grants its jobs and their merges after a passing review and green CI, except J005.
- J005 edits `.agents/roles/retrospective.md`, an operator-reserved file: its diff goes to the operator before merge.
- Runs before I0081 so the initiative-branch samples are measured with the new ledger data.

## J001

- Status: completed
- Objective: XS is an official size smaller than S: the sizing guide and both glossaries define it, the ledger reads it, and the record check rejects sizes outside XS/S/M/L (P3).
- Size: S
- Depends on: None
- Blocker: None.
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Next step: None.

### Acceptance

- Guides, glossaries and the brief template name XS as a size; the ledger reports XS; the record check refuses other sizes; existing records still pass

### Evidence

- PR #503 merged after V004 pass and V005 delta pass; CI green at 6f37055c; XS size accepted

## J002

- Status: completed
- Objective: Job integration runs miss detection and appends tool-detected ci-only blocks, so the ledger counts CI-only failures (P1).
- Size: M
- Depends on: None
- Blocker: None.
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Next step: None.

### Acceptance

- Integration appends tool-detected ci-only blocks; a detection failure only warns; tests include a negative control

### Evidence

- PR #504 merged after V007 pass; S1 fixed at operator request (job-scoped ci-only detection); CI green at 1f4068b2; F9 known-limit

## J003

- Status: completed
- Objective: The job verification tier runs the spawn-budget check when tests change (P2).
- Size: S
- Depends on: None
- Blocker: None.
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Next step: None.

### Acceptance

- A changed test or budgets file makes the job tier run the budget check; a docs-only change does not

### Evidence

- V003 pass on 53887936, V004 pass on 5e49a272 (knip entry after ci-only miss); job-tier verify ok; CI green on PR #502 at a0fe2119

## J004

- Status: completed
- Objective: Review preparation derives a delta review's base from the previous review's candidate and expands short SHAs (P4).
- Size: S
- Depends on: None
- Blocker: None.
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Next step: None.

### Acceptance

- Short SHAs are expanded; a delta review base defaults to the prior review candidate; an ambiguous prefix is refused

### Evidence

- V002 pass on 131c180a, V003 pass on 9be20315 (budget raise after ci-only miss); job-tier verify ok 34 s; CI green on PR #501 at 559475a1

## J005

- Status: completed
- Objective: `.agents/roles/retrospective.md` agrees with proposal-only retrospectives (P5, open S3).
- Size: S (wording in 12 files plus one test map, after the operator chose to align every trigger)
- Depends on: J001
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Every retrospective trigger in roles, skills, guides and the template states proposal at initiative close or explicit session close or operator request; planner sizes include XS; the operator approved the reserved diff

### Evidence

- PR #505 merged (eeb973da) after V001 fail and V002 pass on 1ae0f985, green CI at 2dd49f32; job-tier verify ok; V002 S1-S3 pre-existing wording suggestions fixed at session close (operator 2026-12-06).
