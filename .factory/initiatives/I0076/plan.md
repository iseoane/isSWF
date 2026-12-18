# I0076: Director runs that continue, ask and show

Type: enhancement

## Objective and authority

Close issues #469 (continue a finished run), #471 (a launched coordinator can ask the operator while it runs) and #470 (director pane). They share one cause: director launches are one-shot headless runs. Operator request 2026-12-02 ("ok crea el plan para todas las issues") after triage. Plan only; dispatch needs the operator's start. Operator 2026-12-07 ("dale!"): start, under the default initiative-branch flow; starting grants the jobs and their merges after a passing review and green CI.

## Decisions

- Coordinator recommendation: order J001 → J002 → J003 → J004; J005 can run in parallel with J001.
- Operator 2026-12-07 ("J002 ok"): J002 uses a separate `isswf-director continue <runId>` subcommand (coordinator recommendation; alternative was `launch --resume <runId>`).
- Operator 2026-12-07 ("J003 relanza la investigacion y para poder decidir y arrancar el j004"): relaunch the J003 research; the operator then picks the J004 option from its report.
- Operator 2026-12-07 ("tu recomendacion"): J004 builds option B' of the J003 report (resume-per-answer over J001, J002 and J006); the live relay and the new-window launch become proposals. The answers file is not a grant: every continuation still needs its own grant file. J004 splits into J004 (question convention), J008 (`continue --answers-file`) and J009 (live ask-answer-resume on Linux). Windows-only verification that CI cannot cover goes to I0088 (operator: "lo que dependa de windows puro y no se pueda con la CI, va a la I0088").
- #470 and #471 were sized L; split here into S/M jobs.
- Coordinator 2026-12-07 (J001 design, within the issue's proposal): `launch --follow-up <runId>` pairs the previous result's numbered questions with the operator's numbered answers and repeats the original task, stored as `task.md` in new runs; see J001 brief r2.
- Operator 2026-12-07 ("ok adelante con el panel del director"): start J005 in parallel with J001.
- Operator 2026-12-07 ("tienes autorizacion para el j009"): J009's live model calls are authorized; the coordinator leads I0076 to its close.
- Operator 2026-12-07 ("Adelante con todas y con los jobs pendientes o en curso que actualicen con understanding lo que sea necesario"): the README review proposals ship in PR #512 on main. Each open job (J006, J007, J009) updates the README and guides its change affects, written with isswf-understanding for a first-time reader. J006 also carries the README items that depend on I0076: mention the optional director panel, say the director can continue a run with the operator's numbered answers, and check whether `docs/en|es/director.svg` needs it.
- Operator 2026-12-07 ("Esos 3 errores en hooks no deberíamos arreglarlos?", then "010"): fix the three pre-existing `claude plugin test` failures as J010 of I0076.
- Operator 2026-12-05: the director gets the same improvements as the coordinator (I0080): not one Markdown with everything, but a backbone plus per-stage references. Added as J007, after I0080's split.

## J001

- Status: completed
- Size: S
- Objective: A follow-up launch after a run that ended with questions sends quoted question/answer pairs, not bare answers.
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The director builds the follow-up prompt from the previous run's questions and the operator's verbatim answers.
- A test covers a run with numbered questions and bare answers.

### Evidence

- V004 pass at c0417c95; job verify pass at c0417c95

## J002

- Status: completed
- Size: M
- Objective: The director continues a recorded run's child session instead of relaunching from scratch.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-director continue <runId>` reuses the recorded session where the host supports it, else refuses with a clear limit.
- Inventory, capacity lock and a newly recorded grant still apply to every continuation.
- Tests cover success, missing session and missing grant on Windows and Linux.

### Evidence

- V003 pass at cf457b83; job-tier verify 29/29 at cf457b83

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

- Status: completed
- Size: S
- Objective: The director's launch prompt tells the child coordinator to end its turn with numbered questions when it needs an operator decision.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `buildPrompt` carries the fixed question convention line on both hosts; the director skill and en/es guides describe it; tests cover both hosts.

### Evidence

- V001 pass at d291ebb6; job-tier verify 29/29 at d291ebb6

## J005

- Status: completed
- Size: M
- Objective: A director pane, off by default, shows each inventoried project with its open initiatives, job counts, next job and jobs awaiting the operator.
- Depends on: None
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Claude Code mod and Pi widget render the `portfolio` data; stale projects flagged.
- Opens when the director loads or on `/isswf-director-pane`.

### Evidence

- V003, V004, V005 pass at 2d1c7663; job verify 37/37 at 2d1c7663; claude plugin test 78 pass, 3 base fails

## J006

- Status: completed
- Size: S
- Objective: The director pane shows launched runs with their state and a waiting-for-operator marker.
- Depends on: J005, J002
- Brief: [brief-r2.md](jobs/J006/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each run shows project, runId, host, times and state; a finished run whose result holds questions is marked waiting for operator.
- A running run shows its last activity; the section refreshes on run state change, not on a fixed poll.

### Evidence

- V001 and V002 fail fixed in A003 and A004; V003 pass at f9211dea; job verify 37/37 at f9211dea; claude plugin test 80 pass, 3 base fails

## J008

- Status: completed
- Size: S
- Objective: `isswf-director continue <runId> --answers-file <file>` sends the operator's answers, paired with the previous run's questions as J001 builds them, to the resumed session; a grant file is still required.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A continuation with answers and a grant resumes the session with the paired prompt; one without a grant is refused; tests cover Claude and Pi, run by CI on Linux and Windows.
- The J004 texts that say `continue` pairs answers (director skill, en/es operations guide, `QUESTION_CONVENTION`) are true at J008's candidate.

### Evidence

- V001 pass, V002 pass at 2654e72b; job verify 29/29

## J009

- Status: completed
- Size: S
- Objective: One live Linux run per host of ask, answer and resume against a real coordinator shows the B' flow works end to end, or names what fails.
- Depends on: J004, J006, J008
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Observed streams show the same session resumed with the paired answers on Claude Code and Pi; failures produce an issue draft with evidence. The Windows run is I0088 work.

### Evidence

- [A001](jobs/J009/A001.md): on Linux, Claude and Pi each asked two numbered questions, were marked waiting by the pane reader, and `continue --answers-file` resumed the same session id with the paired answers; no defect, so no issue draft; evidence-only job, no code change to review

## J007

- Status: completed
- Size: M
- Objective: Apply the I0080 structure to the director: a short skill backbone plus per-stage references loaded on demand, instead of one Markdown file holding everything; include the director rules added by J001-J006.
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The director skill is a backbone plus stage references following the I0080 pattern, with no rule lost and words loaded per activation measured as in I0080 J001.

### Evidence

- V002 pass at 4753abed (after V001 fail); job verify 37/37 at 4753abed; words per activation 1129 before, 447 show-only

## J010

- Status: completed
- Size: S
- Objective: The three `claude plugin test` failures present at the base (two push-gate tests, one Windows-path card test) pass, fixed at their cause.
- Depends on: None
- Brief: [brief-r1.md](jobs/J010/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `claude plugin test .` passes in full; each failure's cause is recorded; no assertion is weakened; a cause in gate or authority code is reported to the operator instead of changed.

### Evidence

- V001 pass at 738beed0; job verify pass at 2d2de778 (main and initiative merged); claude plugin test 83 pass, 0 fail

## Proposals

- Record check: accept reviewer finding IDs with a hyphen (such as `R3-1`) in `Finding resolutions`; today only `[A-Z]+<digits>` passes, so J005 V003 renamed them to S1, S2 and I1. Accepted 2026-12-07 (operator); I0091 J005. Resolved: I0091 J005 (record-check FINDING_ID accepts hyphens); confirmed 2026-12-18 in I0108.
