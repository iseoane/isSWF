# I0088: Work that needs a Windows machine

Type: enhancement

## Objective and authority

Collect the work that can only be done or verified on Windows, to run later from the Windows machine. Operator request 2026-12-06 ("deja una iniciativa para todo lo que dependa obligatoriamente de Windows para más adelante"). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06: I0081 J001 runs on Linux only; its Windows part moves here.
- Operator 2026-12-07: Windows-only verification that CI cannot cover goes here until I0088 closes; I0076 J009's Windows run is J002.
- Operator 2026-12-07 ("adelante con la iniciativa I0088"): initiative start; J001 and J002 granted.
- Coordinator 2026-12-07 asked: add J003 to fix the Windows-only test failures pre-existing at 45638c09 (tests/isswf-director.mjs:686 expects bare `claude` but gets the resolved `claude.exe`; tests/isswf-projects.mjs:336 asserts a Linux-only path rule)? Operator 2026-12-07: "ok".
- I0076 J005 V004 I2: during J001, check on Windows whether Claude `fs.stat` reports a junction as `isLink`; if not, the Claude director pane follows a linked state directory.

## J001

- Status: in-progress
- Objective: The I0081 J001 dogfooding loop runs the setup, coordinator start and status journeys on Windows for Pi and Claude Code, and fixes or names what fails there.
- Size: S
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: Worker fixes the Windows .cmd host spawn and records the Windows run.

### Acceptance

- The journeys run unattended on Windows per host, or the missing host capability is named
- A failed journey produces an issue draft with needs-triage and evidence

### Evidence

- None.

## J002

- Status: pending
- Size: S
- Objective: The I0076 J009 live ask, answer and resume run on Windows for Claude Code and Pi, or the failing step named.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: Needs the Windows machine and I0076 J009 integrated.
- Next step: Start from the Windows machine on the operator's go.

### Acceptance

- Observed Windows streams show the same session resumed with the paired answers per host; failures produce an issue draft with needs-triage and evidence.

### Evidence

- None.

## J003

- Status: pending
- Size: S
- Objective: tests/isswf-director.mjs and tests/isswf-projects.mjs pass on Windows, with their Linux behavior unchanged.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief after J001 integrates.

### Acceptance

- Both tests pass on Windows and Linux; tests/isswf-director.mjs stays within its spawn budget in tooling/quality/test-budgets.json.

### Evidence

- None.
