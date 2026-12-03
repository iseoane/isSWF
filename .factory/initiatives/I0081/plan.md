# I0081: Self-improving loops

Type: enhancement

## Objective and authority

The factory finds its own defects and frictions through dogfooding, and widens delegated acceptance only on measured evidence. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

- None of these jobs grants dispatch, merge or release by itself.
- J003 needs escaped-defect data from I0082 J001.
- Changes to the factory's own guards, checks and authorization rules always keep a human gate.

## J001

- Status: pending
- Objective: A dogfooding loop walks isSWF's own user journeys with isswf-e2e on Pi and Claude Code, Linux and Windows, and opens needs-triage issues on failure.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Start J001 on the operator's go.

### Acceptance

- At least the setup, coordinator start and status journeys run unattended per host and platform, or the missing host capability is named
- A failed journey produces an issue draft through isswf-issue with needs-triage and evidence
- It runs only on an explicit operator start or schedule grant

### Evidence

- None.

## J002

- Status: pending
- Objective: Agents can record a friction at the moment it happens, and the records are collected for the retrospective.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Start J002 on the operator's go.

### Acceptance

- Attempt, research and review records accept a friction entry (what cost effort, evidence, suggested fix)
- A command lists frictions across an initiative
- Feeds the I0082 friction ledger

### Evidence

- None.

## J003

- Status: pending
- Objective: Delegated acceptance widens only while a measurable criterion holds.
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: Needs escaped-defect data from I0082 J001.
- Next step: Start J003 on the operator's go.

### Acceptance

- The criterion (escaped-defect rate under a threshold for N jobs, rollback exercised) is recorded per project
- A check reports whether it currently holds
- Changes touching the factory's guards, checks or authorization rules are excluded and always go to the operator

### Evidence

- None.
