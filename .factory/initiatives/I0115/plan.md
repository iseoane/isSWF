# I0115: Native Windows panel and AutoWakeUp verification

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-20: The operator transferred Windows-specific I0114 work here so I0114 can proceed separately. Planning only. Preserve Windows CI on every applicable change. No Windows pass is inferred from Linux, fixtures or CI discovery. Use the actual I0114 delivered candidate or a verified descendant; record host versions and provenance. Do not copy credentials, private sessions or raw logs.

## J001

- Status: pending
- Size: M, two native interactive Windows hosts with input and resize checks.
- Objective: Validate the I0114 panel on native Windows Pi and compare with interactive Claude Code on Windows.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: Requires Windows host access and an identifiable panel candidate.
- Next step: On separate start, obtain authorized native sessions and prepare the comparison.

### Acceptance

- Compare wide, narrow and short terminals, full-width input, focus, shortcuts, resize, scrolling, draft retention, project switching, job navigation, stale/unavailable/overflow runs, last action and the director. Verify trust, reload, shutdown, path handling and no unrelated project data. Retain sanitized paired captures and document discrepancies or verified fixes.

## J002

- Status: pending
- Size: M, native provider event and timer lifecycle comparisons.
- Objective: Verify the Pi Claude and Codex AutoWakeUp experience against Claude Code on Windows.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: Requires the J003 outcome of I0114 and authorized Windows sessions.
- Next step: Prepare a bounded Windows comparison without assuming permission for provider calls.

### Acceptance

- Verify signal provenance, threshold, local reset plus five minutes, explicit opt-in, absent or stale data, one-shot delivery, cancellation, timer replacement, duplicate events, session/project/provider changes, safe resumption and no authorization from a timer. Separate synthetic fixtures from native observations. Record unresolved Windows gaps and regressions without claiming parity.
