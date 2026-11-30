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
- Blocker: J002 must make check-quality pass on windows-latest before the measurement can be repeated.
- Next step: after J002, redispatch the measurement workflow (runs=3) and write the report. Operator decision 2026-11-30: fix the five tests first ("Arreglar los 5 tests").

### Acceptance

- At least three full runs on Windows at one recorded head, with machine, Node and Git versions, concurrency and cache state; total wall-clock with spread.
- Per-script time and spawn counts ranked; the top scripts covering most of the critical path identified, with the limiting work (process spawns, git fixtures, release packaging, timeouts) supported by observations.
- A bounded remedy proposal per bottleneck with its expected effect, or an inconclusive result naming the next discriminating probe.

## J002

- Status: in-progress
- Size: S-M (Windows portability of five tests or the code they cover; no behavior change on Linux)
- Objective: `node tools/check-quality.mjs` passes on windows-latest: tests/audit-archive.mjs, tests/bun-release.mjs, tests/initiative-next-action.mjs, tests/issue-intake.mjs and tests/release-package.mjs no longer fail there.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Dispatch a background worker in a job worktree.

### Acceptance

- Each of the five failures has a stated root cause from evidence (code reading plus a Windows observation), and a fix at that cause; a product-code fix keeps grant/identity guarantees (no weakened matching).
- A dispatch of measure-check-quality.yml on the job branch (runs=1) ends with check-quality PASS on windows-latest; Linux CI passes.
- V002 F6 of J001 is fixed: development.md line 61 (EN/ES) no longer says CI never sets ISSWF_CHECK_BUDGETS.

### Evidence

- None.
