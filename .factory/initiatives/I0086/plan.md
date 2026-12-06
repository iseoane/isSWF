# I0086: Retrospective 2026-12-06 proposals

Type: enhancement

## Objective and authority

Apply the proposals of `.factory/retrospectives/2026-12-06-session-close.md`, all accepted by the operator on 2026-12-06 ("admitamos XS" for P3, "acepto todos" for P1, P2, P4 and P5). Each job keeps the effect check its proposal names.

## Decisions

- Operator 2026-12-06 ("acepto todos"): all proposals accepted; starting this initiative grants its jobs and their merges after a passing review and green CI, except J005.
- J005 edits `.agents/roles/retrospective.md`, an operator-reserved file: its diff goes to the operator before merge.
- Runs before I0081 so the initiative-branch samples are measured with the new ledger data.

## J001

- Status: pending
- Objective: XS is an official size smaller than S: the sizing guide and both glossaries define it, the ledger reads it, and the record check rejects sizes outside XS/S/M/L (P3).
- Size: S
- Depends on: None
- Blocker: None.
- Next step: brief.

## J002

- Status: pending
- Objective: Job integration runs miss detection and appends tool-detected ci-only blocks, so the ledger counts CI-only failures (P1).
- Size: M
- Depends on: None
- Blocker: None.
- Next step: brief.

## J003

- Status: pending
- Objective: The job verification tier runs the spawn-budget check when tests change (P2).
- Size: S
- Depends on: None
- Blocker: None.
- Next step: brief.

## J004

- Status: pending
- Objective: Review preparation derives a delta review's base from the previous review's candidate and expands short SHAs (P4).
- Size: S
- Depends on: None
- Blocker: None.
- Next step: brief.

## J005

- Status: pending
- Objective: `.agents/roles/retrospective.md` agrees with proposal-only retrospectives (P5, open S3).
- Size: XS
- Depends on: J001
- Blocker: None.
- Next step: operator reviews the diff before merge.
