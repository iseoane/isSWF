# I0098: I0097 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator accepted I0097 retrospective P1-P4 ("ok"): J001 = P1, J002 = P2, J003 = P3, J004 = P4; per-job-pr merges as in I0097; no release.

## J001

- Status: pending
- Size: XS
- Objective: The reviewer enumerates only input variants the real flow can produce and treats not-material resolutions as settled
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- The review reference bounds variant enumeration to inputs produced by the factory tools and real Git histories, and says coordinator not-material resolutions are not reopened, without duplicating the I0094 P1 text.

### Evidence

- None.

## J002

- Status: pending
- Size: XS
- Objective: isswf-pi-launch names the provider error of a failed launch
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- A launch whose trace ends in an assistant errorMessage (for example a usage limit) returns that message in its failed result, covered by a test.

### Evidence

- None.

## J003

- Status: pending
- Size: XS
- Objective: isswf-review-prepare records git diff --check over the reviewed range
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- The review checks the handoff names include the exit status of git diff --check base candidate, covered by a test.

### Evidence

- None.

## J004

- Status: pending
- Size: S
- Objective: The integration gate finds the verification stamp of a verified candidate
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare a brief.

### Acceptance

- Root cause of the missing stamp for verified candidates (I0097 J001 056ac027, J002 553606ee) is established and fixed or documented, with a regression test when it is a defect.

### Evidence

- None.
