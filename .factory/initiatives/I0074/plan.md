# I0074: Measure and reduce check-quality wall-clock time on Windows

Type: research

## Objective and authority

`node tools/check-quality.mjs` takes more than 10 minutes on Windows, which makes the per-initiative closing check costly. Measure where the time goes and reduce it without weakening coverage, following the isswf-performance skill. Operator decision 2026-11-30: "ok apoyate /isswf:isswf-performance", after closing I0073 and the v1.11.3 patch release.

## Decisions

- Coordinator decision: J001 only measures (diagnose); the remedy job is planned from its evidence, not before.
- Coordinator decision: no change to the AGENTS.md closing-check rule without an explicit operator decision.
- Operator decision 2026-11-30: measure on a GitHub-hosted Windows runner ("Runner Windows de CI"), through a manual workflow; runner timings are indicative of, not identical to, the operator's machine.

## J001

- Status: blocked
- Size: S (measurement and report, no tool behavior)
- Objective: a reproducible Windows baseline of `check-quality` that names the scripts and causes that dominate wall-clock time.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: All three Windows runs failed on five tests, so check-quality printed no per-script data; the operator chooses the next probe.
- Next step: operator decision on the next discriminating probe (see Evidence).

### Acceptance

- At least three full runs on Windows at one recorded head, with machine, Node and Git versions, concurrency and cache state; total wall-clock with spread.
- Per-script time and spawn counts ranked; the top scripts covering most of the critical path identified, with the limiting work (process spawns, git fixtures, release packaging, timeouts) supported by observations.
- A bounded remedy proposal per bottleneck with its expected effect, or an inconclusive result naming the next discriminating probe.
