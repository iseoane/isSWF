# I0105: Running subagents panel

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-17: Operator chose "Lectura acotada" for J002 V001/V002 P1: the Claude pane reads only the end of `stream.ndjson` through a spawned process (`tail -c` on Linux, PowerShell on Windows); AC2 stands unchanged. Correction A003 (last cycle) also fixes S3.
- 2026-12-17: Operator proposal, during I0104: a small panel above the initiatives that lists the running subagents, with status-line-style information on each line. Proposed two jobs: a run record that dispatch writes when it starts, and the panel section that reads it. Liveness comes from the recorded pid and `result.json`, never from process-name matching. Operator: "ok". Prepared only; no job is started.
- 2026-12-17: Operator started I0105 in parallel with I0104 ("podriamos arrancar en paralelo el I0105?", "asi avanzamos en ambas iniciativas"). J001 starts under brief r1 on Claude Sonnet medium.
- 2026-12-17: Operator: "en el panel del director podiamos hacer lo mismo!". Added J003: the director panel shows the same lines for every project, so `run.json` also records the project.
- Operator 2026-12-18: retrospective accepted, record `.factory/retrospectives/2026-12-18-i0103-i0105.md` (the operator asked for it on 2026-12-18; recorded by I0108 J018).

## J001

- Status: completed
- Size: S
- Objective: A dispatch run records who it is and how it runs when it starts
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf dispatch` writes `run.json` in its record directory before it launches the agent. The file holds the project, initiative, job, role, agent, model, effort, start time, pid and task file. Covered by tests that do not call a model on Linux and Windows path forms, and documented in the en/es guides.
- A reader tells running, finished and orphaned runs apart from `run.json`, the pid and `result.json` alone: a finished run has `result.json`; an orphaned run's pid is gone without one. Process names are never matched.

### Evidence

- V002 pass at 3e28cfe8; job tier exit 0

## J002

- Status: completed
- Size: M
- Objective: The initiatives panel shows the running subagents above the initiatives
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- In Claude Code, the panel section in `hooks/register.tsx` lists one line per running or orphaned run, above the initiatives. Each line shows initiative, job, role, model and effort, elapsed time, tokens and cost so far, and the last action, read from the end of `stream.ndjson` without reading the whole file. Finished runs leave the list.
- Pi's support for the same view is decided in the brief: built, or a recorded limit. Tests cover the parsing and liveness without model calls on Linux and Windows; the en/es guides state it.

### Evidence

- V003 pass (delta); job tier exit 0

## J003

- Status: completed
- Size: S
- Objective: The director panel shows the running subagents of every project
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The director panel lists the running and orphaned runs of every project it shows, grouped by project, with the same line content and liveness rules as J002, reusing its reader. Tests run without model calls on Linux and Windows; the en/es guides state it.

### Evidence

- V002 pass at e9b9f181 and V003 pass at 2d5f35f6 (delta: coordinator fixes for the Pi resource list and the Windows prune test; packaging change approved by the operator); merged into initiative/I0105; PR #71 merged at 2d5f35f6 on green CI (run 50152655367); close verification at the base head in close-verification.json.
