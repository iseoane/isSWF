# I0047: Pi initiatives sidebar and loopback panel retirement

Type: enhancement

Split from I0046 by the operator on 2026-11-11. Consumes the packaged snapshot from I0046 J004. Same sizing rule as I0046: every job is S or M, never L. Plan approval is preparation only; each job needs an explicit operator start.

## J001

- Size: S
- Status: completed
- Objective: Research the supported Pi extension mechanism for a persistent sidebar fed by the snapshot.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None. I0046 J004 completed; operator start 2026-11-28 ("ponte con el I0047").
- Next step: None.

### Acceptance

- Read-only report naming the Pi API, activation in coordinator sessions, refresh options, Windows/Linux limits and a recommendation or a documented blocker.

### Evidence

- [Research note](jobs/J001/research-note.md); spec review [V001](jobs/J001/V001.md) fail, correction [A001](jobs/J001/A001.md), [V002](jobs/J001/V002.md) pass.

## J002

- Size: M
- Status: completed
- Objective: Implement a Pi widget above or below the editor that shows a compact summary of the snapshot (operator decision 2026-11-28): one line per active initiative with its open, blocked and next job, plus unopened initiatives.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None. Operator start 2026-11-28 ("Coordinador encárgate de la iniciativa"); integration of tools/factory-package.mjs and tools/build-release.mjs still needs the operator's approval.
- Next step: None.

### Acceptance

- Shared snapshot fixtures render the compact summary, consistent with the Claude pane's counts, within the 10-entry widget cap with an overflow line.
- The widget survives `/reload` and resume in a coordinator session (latch rebuilt from session entries); it is absent when `setWidget` is missing or the project is not trusted.
- Shown only in coordinator sessions; no extra model calls; Linux and Windows evidence; en/es docs updated.

### Evidence

- Attempts [A001](jobs/J002/A001.md), [A002](jobs/J002/A002.md); reviews [V001](jobs/J002/V001.md) fail, [V002](jobs/J002/V002.md) pass, [V003](jobs/J002/V003.md) pass; known limit S6; packaging change approved by the operator 2026-11-28; PR #434.

## J003

- Size: M
- Status: completed
- Objective: Retire the loopback panel tools/isswf-panel.mjs once both host views cover its use.
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: J002 and I0046 J008 completed; operator start 2026-11-28 ("Coordinador encárgate de la iniciativa") covers the gap list; operator accepted the gap list and the removal 2026-11-28 (gap-list.md, Operator decision).
- Next step: None.

### Acceptance

- Gap list reviewed by the operator; no unique capability lost without explicit acceptance.
- Panel code, tests, package entries and en/es docs removed or migrated together; quality checks and CI pass.

### Evidence

- [Gap list](jobs/J003/gap-list.md) with the operator decision; attempt [A001](jobs/J003/A001.md); review [V001](jobs/J003/V001.md) pass; docs-only coordinator fix of S1 and S2 recorded as an override; known limit I1.

## Close

- All jobs completed; last merged in #435 as a4da008466dbd11a38dd0ec97a9c13cdef811c73. Full local check at a4da008466dbd11a38dd0ec97a9c13cdef811c73 passed (check-quality: 1474 s); CI passed (close-verification.json).
