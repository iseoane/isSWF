# I0076: Director runs that continue, ask and show

Type: enhancement

## Objective and authority

Close issues #469 (continue a finished run), #471 (a launched coordinator can ask the operator while it runs) and #470 (director pane). They share one cause: director launches are one-shot headless runs. Operator request 2026-12-02 ("ok crea el plan para todas las issues") after triage. Plan only; dispatch needs the operator's start. Operator 2026-12-07 ("dale!"): start, under the default initiative-branch flow; starting grants the jobs and their merges after a passing review and green CI.

## Decisions

- Coordinator recommendation: order J001 → J002 → J003 → J004; J005 can run in parallel with J001.
- Operator 2026-12-07 ("J002 ok"): J002 uses a separate `isswf-director continue <runId>` subcommand (coordinator recommendation; alternative was `launch --resume <runId>`).
- Operator 2026-12-07 ("J003 relanza la investigacion y para poder decidir y arrancar el j004"): relaunch the J003 research; the operator then picks the J004 option from its report.
- Pending operator decision (J004): which J003 option to build.
- #470 and #471 were sized L; split here into S/M jobs.
- Coordinator 2026-12-07 (J001 design, within the issue's proposal): `launch --follow-up <runId>` pairs the previous result's numbered questions with the operator's numbered answers and repeats the original task, stored as `task.md` in new runs; see J001 brief r2.
- Operator 2026-12-07 ("ok adelante con el panel del director"): start J005 in parallel with J001.
- Operator 2026-12-05: the director gets the same improvements as the coordinator (I0080): not one Markdown with everything, but a backbone plus per-stage references. Added as J007, after I0080's split.

## J001

- Status: in-progress
- Size: S
- Objective: A follow-up launch after a run that ended with questions sends quoted question/answer pairs, not bare answers.
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: Pi worker A001 on brief r2.

### Acceptance

- The director builds the follow-up prompt from the previous run's questions and the operator's verbatim answers.
- A test covers a run with numbered questions and bare answers.

### Evidence

- None.

## J002

- Status: pending
- Size: M
- Objective: The director continues a recorded run's child session instead of relaunching from scratch.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Start after J001 on the operator's go.

### Acceptance

- `isswf-director continue <runId>` reuses the recorded session where the host supports it, else refuses with a clear limit.
- Inventory, capacity lock and a newly recorded grant still apply to every continuation.
- Tests cover success, missing session and missing grant on Windows and Linux.

### Evidence

- None.

## J003

- Status: completed
- Size: S
- Objective: A research report compares an interactive launch against a question relay for asking the operator while a launched coordinator runs.
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Both options assessed on Claude Code and Pi, Windows and Linux, with observed behavior and versions.
- Report states guard impact, cost and a recommendation; unknowns stay explicit.

### Evidence

- [research-report.md](jobs/J003/research-report.md): recommends resume-per-answer (B') built on J001, J002 and J006; live relay and new window deferred as proposals

## J004

- Status: awaiting-human
- Size: M
- Objective: The selected option lets the operator answer a launched coordinator without leaving the director.
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: Operator selects the option from the J003 report and decides whether an answers file is the continuation's grant.
- Next step: Choose the option and split it into S/M jobs.

### Acceptance

- Defined after the J003 decision; the run, grant and capacity stay recorded.

### Evidence

- None.

## J005

- Status: in-progress
- Size: M
- Objective: A director pane, off by default, shows each inventoried project with its open initiatives, job counts, next job and jobs awaiting the operator.
- Depends on: None
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: Pi worker A001 on brief r2, in parallel with J001.

### Acceptance

- Claude Code mod and Pi widget render the `portfolio` data; stale projects flagged.
- Opens when the director loads or on `/isswf-director-pane`.

### Evidence

- None.

## J006

- Status: pending
- Size: S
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

## J007

- Status: pending
- Size: M
- Objective: Apply the I0080 structure to the director: a short skill backbone plus per-stage references loaded on demand, instead of one Markdown file holding everything; include the director rules added by J001-J006.
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Wait for I0080 J002 (coordinator split) to merge; then brief from its approved map.

### Acceptance

- The director skill is a backbone plus stage references following the I0080 pattern, with no rule lost and words loaded per activation measured as in I0080 J001.

### Evidence

- None.
