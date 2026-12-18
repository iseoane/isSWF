# I0108: Workflow review

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-18: Operator asked to walk the coordinator workflow stage by stage, asking per stage what the coordinator does, which resources it uses and which guards enforce it. After stage 1 (intake) the operator observed that interviews and researchers are almost never selected and that already-existing code is often missed. Evidence: in the committed briefs `isswf-interview` is declined about 57 times and never selected (48 times "acceptance is written"); `roles/researcher` is selected in 2 briefs. Operator: "crear una iniciativa de revision de flujo, vamos a meter en ella lo que salga de la revision que vamos a hacer". This records the initiative and its proposals; it starts no job.

## Proposals

- P1 (stage 1, interview): refuse "acceptance is written" as the interview decline reason unless the brief cites an operator decision in the plan's `## Decisions`; otherwise the coordinator offers the interview in one line. Mechanical check in the plan commit guard.
- P2 (stage 1, research): before an S-or-larger brief, require an impact map (consumers, existing guards, reusable helpers) from a researcher or from the coordinator with Codegraph, and check that the brief carries it.
- P3 (stage 1, child results): `record-check` verifies the required result sections of a diagnostician (reproduction, causal evidence) and of a researcher (reading map); quality stays a semantic judgment.
- P4 (stage 1, memory guard): the memory-use hook checks presence only, not order; consider requiring the Engram/Codegraph call before the first plan or brief edit.
- P5 (stage 2, brief grounding): the brief's reading map (consumers, reusable helpers, tests) and quality inventory become required sections the plan commit guard checks for presence.
- P6 (stage 2, sizing): the dispatch guard refuses an L job unless the plan's `## Decisions` records the operator's decision to keep it whole.
- P7 (stage 2, planner): the planner has no trigger and is invisible to `Methodology considered`; add it to the trigger table (several jobs, shared contracts or state, or an M-or-larger job across modules), drop the planning.md wording that assumes the coordinator plans alone, and let the planner or researcher deliver the P2 impact map.

## J001

- Status: in-progress
- Size: S, coordinator conversation with the operator, records only
- Objective: Review the coordinator workflow stage by stage with the operator and record each finding as a proposal
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Review stage 2 (plan and brief) with the operator.

### Acceptance

- Every workflow stage (intake, plan and brief, dispatch, review, integration, closing, retrospective) is walked with the operator; each finding is a `## Proposals` entry with its evidence; the operator chooses which proposals become jobs of this initiative.
