# I0102: acpx as a host-neutral delegation transport

Type: research

Integration: per-job-pr

## Decisions

- 2026-12-14: operator asked why delegation is host-specific instead of a CLI any agent supports, such as acpx, and asked the coordinator to research it directly (no researcher dispatch). After the findings and the point that acpx could let almost any agent coordinate or be delegated, the operator answered "adelante con el piloto, y con el resultado haz una estimacion del proyecto final": first Claude and Pi, more agents later. J001 = the pilot and the estimate, by the coordinator inline.
- 2026-12-14: operator: keep `main` safe; a local branch `backup/pre-acpx` was created at 8815c094ed4c48bbf6d9e150a657d2d1df15bf2a. The pilot does not change delegation code; results land through a pull request only.
- 2026-12-14: operator first asked for a floating acpx version, then replaced it: pin acpx and the adapters per isSWF release; each release updates them to the latest versions and checks that the tests pass.
- 2026-12-14: asked whether to keep Claude's native Agent tool as a second route. Operator: one route, `isswf dispatch`, and asked whether jobs remove what stops being used; the estimate now has a removal job (7) after the migration.
- 2026-12-14: the command guard (package-acquisition) refused `npm i` and `npx`; the operator ran the scratchpad install of acpx 0.26.0, pi-acp and claude-agent-acp. No guard was changed.

## J001

- Status: awaiting-human
- Size: S
- Objective: Pilot acpx for Claude and Pi delegation and estimate the final project
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Operator reviews the pilot report and the estimate and decides whether to plan the final project; Windows run pending.

### Acceptance

- `pilot-report.md` records each probe (command, observed result, evidence file) for Claude and Pi as delegates, Pi as coordinator delegating to Claude, permissions, MCP tools, model and effort selection, usage data and adapter resolution, and states the Windows run as pending.
- It gives an estimate of the final project for Claude and Pi, broken into jobs with sizes, plus the cost of each later agent and the open decisions.

### Evidence

- Pilot report: [pilot-report.md](pilot-report.md) (Linux; Windows pending).
