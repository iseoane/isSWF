# Job brief J002 / r1

## Identity and authorization

- Source: plan Decisions (operator 2026-12-07); covered by the I0088 initiative start. Risk LOW: evidence-only live run, no code change.
- Target base: main at the commit that records this brief; director code as on main.
- Memory and index: Engram project `isswf` and Codegraph available; Codegraph not needed (no code change).
- Size: S

## Objective and scope

The Windows run of [I0076 J009](../../../I0076/jobs/J009/brief-r1.md): its steps 1-4 (launch with a task needing one operator decision, `status` and pane reader waiting, `continue --answers-file`, same session id with the paired answers), once per host (`claude`, `pi`) on Windows 11.

- Isolation: `ISSWF_INVENTORY` and `ISSWF_DIRECTOR_STATE` in the session scratchpad; real inventory and director state untouched. One scratch Git project per host (J009 limit: a shared project let Pi see Claude's file). Claude runs carry `--max-turns 6 --max-budget-usd 1`.
- The coordinator runs it itself: no code change, a few CLI calls; a worker adds cost without independent value. Attempt record owned by the coordinator.
- Out: code changes (a defect produces an issue draft with needs-triage and evidence instead).

## Acceptance

See plan J002.

## Methodology considered

- isswf-e2e: selected: this is the live journey; evidence is the observed streams.
- isswf-tdd, isswf-writing: not selected: no code or guide change.

## Checks

- Per host: session ids from launch and continuation streams, `status` output, pane reader waiting flag, the pairing in the resumed prompt, wall-clock times and reported costs, in the attempt record.
