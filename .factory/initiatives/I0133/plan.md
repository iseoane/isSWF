# I0133: Examine the reviewer with known cases

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin and start of I0133. The coordinator proposed four steps: choose about 12 real cases, write their answers beforehand, run the current reviewer on them, and then compare another configuration. The operator answered: "Arranca lo del revisor, tenemos ya muchos para observar y comprobar". This starts the first two steps, which make no review call.
- Coordinator 2026-12-26: The operator sees the case list before any exam review runs. The reviews wait for that answer.
- Coordinator 2026-12-26: The cases are real reviewed candidates, not synthetic ones. I0007 tried four synthetic cases and both compared versions got all of them right, so they were too easy.

## Proposals

None.

## J001

- Status: awaiting-human
- Size: M, 12 review calls for each configuration, and their scoring
- Objective: Know how many known defects the reviewer finds and how many false alarms it raises, with the same cases for every configuration
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: Operator question: "Do you accept the 12 cases of cases.md, and may the current reviewer configuration run on them (12 review calls)?"
- Next step: After the answer, prepare the brief and run the 12 reviews one after another with the current configuration.

### Acceptance

- [cases.md](cases.md) holds the cases, their answers and the scoring rules, committed before the first exam review.
- Each configuration runs the same 12 cases with the same methodology, and no reviewer can read the answers or the later records.
- The result gives, for each configuration, the defects detected, the defects underrated, the false alarms, the tokens and the time.
- The conclusion states what 12 cases can and cannot show.

### Evidence

None.
