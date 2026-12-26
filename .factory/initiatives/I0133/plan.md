# I0133: Examine the reviewer with known cases

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin and start of I0133. The coordinator proposed four steps: choose about 12 real cases, write their answers beforehand, run the current reviewer on them, and then compare another configuration. The operator answered: "Arranca lo del revisor, tenemos ya muchos para observar y comprobar". This starts the first two steps, which make no review call.
- Coordinator 2026-12-26: The operator sees the case list before any exam review runs. The reviews wait for that answer.
- Coordinator 2026-12-26: The cases are real reviewed candidates, not synthetic ones. I0007 tried four synthetic cases and both compared versions got all of them right, so they were too easy.
- Operator 2026-12-26: the 12 cases and one round of 12 reviews with the current configuration (Opus, low effort): "ok". Another configuration needs its own answer.
- Operator 2026-12-26: the second round, with Opus at medium effort, on the 8 defective cases and C12, plus the repetitions of the cases that change: "1 si". The clean cases C09, C10 and C11 stay out, because the first round showed that they are not valid clean cases.
- Operator 2026-12-26: correct what C09 and C10 found, and check first whether C10 can cause a wrong merge: "2 si arregla". That work goes to I0134.
- Operator 2026-12-26: the Claude reviewer goes to Opus at medium effort for now, in this repository only, and the coordinator prepares an initiative on the reviewer's references: "Ok", to the question "¿Preparo una iniciativa para esto y pongo `medium` entretanto?". Preparing it starts no review call.
- Coordinator 2026-12-26: retrospective skipped at close (no answer). The operator started I0135 before the offer was made, and can still ask for one.

## Proposals

- P1: correct `PLAN_EDIT_COMMAND` in `tools/isswf-memory-use-core.mjs`, which misses common forms of running `isswf-plan-edit.mjs` and accepts commands that edit no plan (exam C09, reproduced on `main`). Accepted 2026-12-26 by the operator; I0134.
- P2: find out whether `isswf-integrate` can merge a job with a review record that only its branch holds, and correct `reviewCoverage` if so (exam C10, by reading only). Accepted 2026-12-26 by the operator; I0134.

## J001

- Status: completed
- Size: M, 12 review calls for each configuration, and their scoring
- Objective: Know how many known defects the reviewer finds and how many false alarms it raises, with the same cases for every configuration
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- [cases.md](cases.md) holds the cases, their answers and the scoring rules, committed before the first exam review.
- Each configuration runs the same 12 cases with the same methodology, and no reviewer can read the answers or the later records.
- The result gives, for each configuration, the defects detected, the defects underrated, the false alarms, the tokens and the time.
- The conclusion states what 12 cases can and cannot show.

### Evidence

- First round, Opus at low effort, 12 reviews: [results-opus-low.md](results-opus-low.md). 5 of 8 defects detected, 1 underrated and 2 missed; only one valid clean case, so false alarms are not measured.
- Second round, Opus at medium effort, 9 reviews, and 12 repetitions: [results-opus-medium.md](results-opus-medium.md). First pass: medium 6 of 8, low 5 of 8. In the repetitions of the three cases that change, medium detects 5 of 6 and low 1 of 6, for about 11% more cost.
- Attempt [A001](jobs/J001/A001.md). The brief requires no independent review. Medium effort ran 9 of the 12 cases, by the operator's decision, because three are not valid clean cases.
- Close verification: the CI run 51937087498 at b2bd99290b410c70a3cfdce4f74570899149cc9e.
