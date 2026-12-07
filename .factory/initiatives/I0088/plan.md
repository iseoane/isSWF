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
- Next step: Integrate after J003 makes the Windows job tier pass.

### Acceptance

- The journeys run unattended on Windows per host, or the missing host capability is named
- A failed journey produces an issue draft with needs-triage and evidence

### Evidence

- Windows 11 real run at 42515964 (tooling/.local/I0088-J001/run-final/report.json): setup, status, host-pi (4.6 s, pi-launcher.js), host-claude (8.5 s, claude.exe) passed; V002 pass at 12f25958. Junction isLink not observable from a worker (I0076 J005 V004 I2 stays open). Integration waits on J003: the Windows job tier fails on pre-existing tests, so no stamp.

## J002

- Status: completed
- Size: S
- Objective: The I0076 J009 live ask, answer and resume run on Windows for Claude Code and Pi, or the failing step named.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Observed Windows streams show the same session resumed with the paired answers per host; failures produce an issue draft with needs-triage and evidence.

### Evidence

- [A001](jobs/J002/A001.md): on Windows 11, Claude and Pi each asked two numbered questions, were marked waiting by the pane reader, and `continue --answers-file` resumed the same session id with the paired answers; no defect, so no issue draft; evidence-only, no code to review

## J003

- Status: in-progress
- Size: S
- Objective: tests/isswf-director.mjs and tests/isswf-projects.mjs pass on Windows, with their Linux behavior unchanged.
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Worker fixes the two Windows test failures on a branch cut from the J001 head.

### Acceptance

- Both tests pass on Windows and Linux; tests/isswf-director.mjs stays within its spawn budget in tooling/quality/test-budgets.json.

### Evidence

- None.
