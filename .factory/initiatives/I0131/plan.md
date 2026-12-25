# I0131: Judge the process counts that a run already has

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-25: Origin and start of I0131. The coordinator proposed P1 of the I0130 retrospective (`.factory/retrospectives/2026-12-25-i0130.md`) as a new initiative with one job, and the operator answered "si, esto nuevo no tendria retro, y saca patch release". This starts J001, approves the change of the check and of its row in `.factory/verification.json`, and asks for the patch release v1.14.2 after the merge.
- Operator 2026-12-25: no retrospective for I0131.
- Coordinator 2026-12-25: The time of a script that was not selected is not judged. Rows run beside other rows, so their time says less than their process count.

## Proposals

None.

## J001

- Status: in-progress
- Size: S, one check of this repository and its row
- Objective: A job tier reports a budgeted test over its process budget when a row of the same run already counted it, whether or not the test or its budget changed
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: The coordinator implements it on `i0131-j001-a001`.

### Acceptance

- A budgeted test that did not change and whose row counted too many processes fails the budget check, which names it.
- A long time of such a row fails nothing, and no extra test runs.
- A job that changes only `tools/` selects the budget check.
- The guides in both languages agree with it.

### Evidence

None.
