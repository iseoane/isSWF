# I0076: Director runs that continue, ask and show

Type: enhancement

## Objective and authority

Close issues #469 (continue a finished run), #471 (a launched coordinator can ask the operator while it runs) and #470 (director pane). They share one cause: director launches are one-shot headless runs. Operator request 2026-12-02 ("ok crea el plan para todas las issues") after triage. Plan only; dispatch needs the operator's start.

## Decisions

- Coordinator recommendation: order J001 → J002 → J003 → J004; J005 can run in parallel with J001.
- Pending operator decision (J002): \`launch --resume <runId>\` or a separate \`continue\` subcommand.
- Pending operator decision (J004): which J003 option to build.
- #470 and #471 were sized L; split here into S/M jobs.

## J001

- Status: pending
- Objective: A follow-up launch after a run that ended with questions sends quoted question/answer pairs, not bare answers.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Start J001 on the operator's go.

### Acceptance

- The director builds the follow-up prompt from the previous run's questions and the operator's verbatim answers.
- A test covers a run with numbered questions and bare answers.

### Evidence

- None.

## J002

- Status: awaiting-human
- Objective: The director continues a recorded run's child session instead of relaunching from scratch.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: Operator decision: `launch --resume <runId>` or a `continue` subcommand.
- Next step: Operator chooses the command form.

### Acceptance

- The continuation reuses the recorded session where the host supports it, else refuses with a clear limit.
- Inventory, capacity lock and a newly recorded grant still apply to every continuation.
- Tests cover success, missing session and missing grant on Windows and Linux.

### Evidence

- None.

## J003

- Status: blocked
- Objective: A research report compares an interactive launch against a question relay for asking the operator while a launched coordinator runs.
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: Research run stopped by the operator 2026-12-02 before any report.
- Next step: Operator decides whether to relaunch the research.

### Acceptance

- Both options assessed on Claude Code and Pi, Windows and Linux, with observed behavior and versions.
- Report states guard impact, cost and a recommendation; unknowns stay explicit.

### Evidence

- None.

## J004

- Status: awaiting-human
- Objective: The selected option lets the operator answer a launched coordinator without leaving the director.
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: Operator selects the option after J003.
- Next step: Choose the option and split it into S/M jobs.

### Acceptance

- Defined after the J003 decision; the run, grant and capacity stay recorded.

### Evidence

- None.

## J005

- Status: pending
- Objective: A director pane, off by default, shows each inventoried project with its open initiatives, job counts, next job and jobs awaiting the operator.
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: Start J005 on the operator's go.

### Acceptance

- Claude Code mod and Pi widget render the `portfolio` data; stale projects flagged.
- Opens when the director loads or on `/isswf-director-pane`.

### Evidence

- None.

## J006

- Status: pending
- Objective: The director pane shows launched runs with their state and a waiting-for-operator marker.
- Depends on: J005, J002
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: Start after J005 and J002.

### Acceptance

- Each run shows project, runId, host, times and state; a finished run whose result holds questions is marked waiting for operator.
- A running run shows its last activity; the section refreshes on run state change, not on a fixed poll.

### Evidence

- None.
