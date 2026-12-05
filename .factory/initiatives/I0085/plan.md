# I0085: Claude coordinator dispatches worker and researcher as Pi subagents

Type: enhancement

## Decisions

- Operator 2026-12-05: from a Claude Code session, the researcher should run as a Pi subagent on `nan/deepseek-v4-flash` with high thinking and the worker as a Pi subagent on `nan/deepseek-v4-flash` with medium thinking. Today `.agents/hosts/claude-code.md` forbids dispatching through Pi from Claude; the only Claude-to-Pi route is the no-tools reverse reviewer. This initiative decides whether and how to add a tool-bearing Claude-to-Pi route.
- Operator 2026-12-05: the Pi-coordinator side is configured now, outside this initiative (`.pi/settings.json` overrides and `pi` entries in `.factory/dispatch-selection.json`).
- Operator start 2026-12-05: "arranca la I0085".

## J001

- Status: awaiting-human
- Size: M
- Objective: Research a Claude-to-Pi dispatch route for tool-bearing worker and researcher children: launch and model/effort selection, checkout binding and the branch guard, permission and approval route, report retrieval into attempt records, cancellation and recovery, dispatch-guard and `dispatch-selection.json` integration, and Linux plus Windows Git Bash parity. Recommend go/no-go and the smallest viable design.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Operator go/no-go on the researcher-first launcher and the live-probe authorization.

### Acceptance

- A research report grounded in current code and the Pi CLI/pi-subagents behavior, with open risks and a go/no-go recommendation that the operator can decide on.

### Evidence

- [research.md](jobs/J001/research.md): conditional GO, researcher first.
