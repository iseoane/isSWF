# I0097: I0096 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator accepted I0096 retrospective P1-P4 ("Ok a las propuestas"): J001 = P1, J002 = P2, J003 = P3, J004 = P4; per-job-pr merges as in I0096; no release.

## J001

- Status: completed
- Size: S
- Objective: isswf-handoff coverage chains a re-review whose base and candidate equal the previous review's
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A same-range re-review (I0096 J002 V002/V003 shape) passes coverage without an override, covered by a regression test; a review that does not chain still breaks the chain.

### Evidence

- PR #44 merged at 3136e989; reviews V001-V003 in jobs/J001 (V003 pass).

## J002

- Status: completed
- Size: S
- Objective: No review record lands with template verdict lines; review-from fills a prepared skeleton whose only edit is the resolution line
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The record or commit guard refuses a review record whose verdict lines still hold the template text, naming the field; review-from accepts a prepared skeleton edited only in the Finding resolutions line and keeps that line; tests cover both.

### Evidence

- PR #45 merged at 613c1b59; reviews V001-V002 in jobs/J002 (V002 pass; F2, S1, I1 not-material).

## J003

- Status: completed
- Size: XS
- Objective: isswf-verify accepts a relative --project path
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-verify --project . resolves against the working directory and behaves as with the absolute path; a test covers it; docs in both languages updated if they state the refusal.

### Evidence

- PR #42 merged at 789c8dcb; reviews V001-V003 in jobs/J003 (V003 inconclusive with no findings, only implementer attestation).

## J004

- Status: completed
- Size: XS
- Objective: The coordinator runs job-tier verify before preparing the last review round
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator review or closing reference orders isswf-verify --tier job before the final review round, so budget and lint fixes land inside the reviewed range; check-docs passes.

### Evidence

- PR #43 merged at a164e7f1; reviews V001-V003 in jobs/J004 (V003 inconclusive with no findings, closed by git diff --check over the range exit 0).
