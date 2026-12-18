# I0108: Workflow review

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-18: Operator asked to walk the coordinator workflow stage by stage, asking per stage what the coordinator does, which resources it uses and which guards enforce it. After stage 1 (intake) the operator observed that interviews and researchers are almost never selected and that already-existing code is often missed. Evidence: in the committed briefs `isswf-interview` is declined about 57 times and never selected (48 times "acceptance is written"); `roles/researcher` is selected in 2 briefs. Operator: "crear una iniciativa de revision de flujo, vamos a meter en ella lo que salga de la revision que vamos a hacer". This records the initiative and its proposals; it starts no job.
- 2026-12-18: Operator: "estas metiendo todo a proposals cuando deberian ir a la iniciativa... deberian ser jobs de la iniciativa". The review findings are jobs J002-J009 of this initiative, not proposals; P2 (impact map) and P5 (reading map and quality inventory) are one job, J003. Each job is pending until the operator starts it.
- 2026-12-18: Operator asked whether workers really apply the principles and references when they should. Evidence: in the I0104-I0107 attempt records, every Required-resource consumption entry is self-reported (93 mentions, none observed from a trace); reviews often record the selected-method assessment as "not re-run" and two leave it empty. J009 is the trace check of reads; J010 makes the per-resource application statement mandatory.
- 2026-12-18: Stage 4 (review): the Claude reviewer has no shell and reads only the handoff files, so it cannot see consumers outside the diff, and it reruns nothing beyond what review-prepare replays. Operator: "ok a añadir j011 y j012". The reviewer effort (opus/low) was raised as an operator configuration question, not a job.
- 2026-12-18: Asked whether to raise the Claude reviewer effort from low to medium. Operator: "en su momento ponerlo a medium o low no parecia haber gran diferencia". Kept at opus/low.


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

## J002

- Status: pending
- Size: S, one guard rule and its tests
- Objective: The plan commit guard refuses the interview decline reason "acceptance is written" unless the brief cites an operator decision in the plan's `## Decisions`
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A brief whose `Methodology considered` declines isswf-interview with "acceptance is written" and cites no `## Decisions` entry is refused at commit with a named reason; one that cites an operator decision passes; the coordinator skill says to offer the interview in one line otherwise; en/es docs; focused tests on Linux and Windows paths.

## J003

- Status: pending
- Size: M, brief contract plus a guard check across both hosts
- Objective: Every S-or-larger brief carries an impact map (consumers, existing guards, reusable helpers, tests) and the quality inventory, and the plan commit guard checks both sections are present
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- brief.md and the brief template require the impact map and quality inventory sections; the plan commit guard refuses a new S-or-larger brief without them, naming the missing section; XS briefs are exempt; quality stays a semantic judgment; en/es docs; focused tests.

## J004

- Status: pending
- Size: S, record-check sections and tests
- Objective: `record-check` verifies the required result sections of diagnostician attempts (reproduction, causal evidence) and researcher reports (reading map)
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A diagnostician attempt record without a reproduction or causal-evidence section, or a researcher report without a reading map, fails record-check with a named code; complete records pass; en/es docs; focused tests.

## J005

- Status: pending
- Size: S, memory-use hook ordering
- Objective: The memory-use check requires the Engram or Codegraph call before the session's first plan or brief edit, not only somewhere in the session
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A coordinator session that edits a plan or brief before any Engram/Codegraph call gets the note (blocked once in enforce mode) even if it calls them later; a session that calls them first is not reported; observe mode unchanged; Claude hook and Pi extension share the rule; focused tests.

## J006

- Status: pending
- Size: S, one dispatch guard condition
- Objective: The dispatch guard refuses a job sized L unless the plan's `## Decisions` records the operator's decision to keep it whole
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- Dispatching an L job without a recorded keep-whole decision is refused with a named code on both hosts; with the decision it passes; S and M unaffected; en/es operations docs; focused tests.

## J007

- Status: pending
- Size: S, methodology text and trigger table
- Objective: The planner gets a trigger in the coordinator's trigger table and may deliver the impact map
- Depends on: J003
- Brief: [brief-r1.md](jobs/J007/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- The trigger table lists the planner with its trigger (several jobs, shared contracts or state, or an M-or-larger job across modules), so `Methodology considered` must decide on it; planning.md and dispatch.md no longer assume the coordinator plans alone; the impact map of J003 may come from a planner or researcher; en/es docs; the methodology guard test covers the new row.

## J008

- Status: pending
- Size: M, dispatch guard change on both hosts
- Objective: The dispatch guard checks itself what the coordinator checks by hand: initiative status `observed`, the named full SHAs exist, and the brief is unchanged since the document-input checkpoint
- Depends on: None
- Brief: [brief-r1.md](jobs/J008/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- A dispatch whose plan status is not `observed`, whose checkpoint or base SHA does not exist, or whose brief differs from its checkpoint version is refused with a named code by `isswf dispatch` and the host guards on Linux and Windows; the skill's manual-check paragraph is reduced accordingly; focused tests.

## J009

- Status: pending
- Size: M, dispatch inputs and trace reading for Claude and Pi
- Objective: Dispatch verifies that the task file names every methodology resource the brief selects, and the coordinator's result check verifies from the run trace that the child read each one
- Depends on: None
- Brief: [brief-r1.md](jobs/J009/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- `isswf dispatch` refuses a task file that omits the canonical path of a resource the brief marks `selected`; after the run, a command reports each selected resource as observed-read or not-read from `stream.ndjson` for Claude and Pi, and an unread one is reported before review; en/es docs; focused tests without model calls.

## J010

- Status: pending
- Size: S, record-check fields and tests
- Objective: `record-check` refuses attempt and review records whose method and reference application fields are empty, so application is always stated per selected resource
- Depends on: None
- Brief: [brief-r1.md](jobs/J010/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- For a brief that selects methods or required references, an attempt record with an empty `Method application report` or `Required-reference application map`, or a review record with an empty `Selected-method evidence assessment`, fails record-check with a named code; each entry names every selected resource with an outcome (observed in candidate with path/line or commit, not applicable with reason); existing records are swept and the count reported; en/es docs; focused tests.

## J011

- Status: pending
- Size: M, review handoff contents and the reviewer read policy on both hosts
- Objective: The review handoff lists the consumers and tests of the symbols the candidate changes, and the reviewer may read them, so a break outside the diff is visible to review
- Depends on: None
- Brief: [brief-r1.md](jobs/J011/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- `isswf-review-prepare` adds to the handoff the callers and tests of each changed symbol (Codegraph when indexed, a bounded Git search otherwise, with the source named); the reviewer's read policy on Claude and Pi admits exactly those files at the candidate; the reviewer guidance says to assess them; a size bound with a named truncation; en/es docs; focused tests without model calls on Linux and Windows paths.

## J012

- Status: pending
- Size: S, review-prepare refusal and brief guidance
- Objective: A semantic review handoff names the checks of the affected behavior, not only of the changed lines, and is refused without any
- Depends on: None
- Brief: [brief-r1.md](jobs/J012/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- brief.md asks for the checks of the affected behavior (including J011's consumers when available); `isswf-review-prepare` refuses a semantic or combined review whose brief names no check, with a named code; mechanical-only flows are unaffected; en/es docs; focused tests.
