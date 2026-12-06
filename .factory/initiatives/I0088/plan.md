# I0088: Work that needs a Windows machine

Type: enhancement

## Objective and authority

Collect the work that can only be done or verified on Windows, to run later from the Windows machine. Operator request 2026-12-06 ("deja una iniciativa para todo lo que dependa obligatoriamente de Windows para más adelante"). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06: I0081 J001 runs on Linux only; its Windows part moves here.

## J001

- Status: pending
- Objective: The I0081 J001 dogfooding loop runs the setup, coordinator start and status journeys on Windows for Pi and Claude Code, and fixes or names what fails there.
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: Needs the Windows machine and I0081 J001 integrated.
- Next step: Start J001 from the Windows machine on the operator's go.

### Acceptance

- The journeys run unattended on Windows per host, or the missing host capability is named
- A failed journey produces an issue draft with needs-triage and evidence

### Evidence

- None.
