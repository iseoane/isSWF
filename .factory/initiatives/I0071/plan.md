# I0071: Faster full quality check

Type: enhancement

## Objective and authority

`node tools/check-quality.mjs` finishes in a fraction of today's wall-clock time with the same tests and the same pass/fail meaning. Operator request 2026-11-29 ("Adelante coordinador! Vamos con J1+J2") after a measured baseline: about 1216 s summed process time on Windows 11, Node 24, one sequential pass; eight tests take about 73 % (integrate 211 s, handoff 201 s, integration-gate 143 s, verify 94 s, record-new 89 s, plan-commit-guard 61 s, branch-guard 49 s, records-push-guard 43 s). The cost is sequential `spawnSync` of git and node, not code size.

## Decisions

- confirmed by operator 2026-11-29: J1 (parallel runner) and J2 (template fixture repositories) start now; the `node --check` removal (16 s) is not worth a job.
- Coordinator recommendation: no rewrite in another language; the bottleneck is process spawning, which any language would still pay.
- Coordinator recommendation: J1 and J2 touch disjoint files and run in parallel worktrees.

## J001

- Status: completed
- Objective: `check-quality` runs its test scripts concurrently in a bounded worker pool instead of one sequential `spawnSync` chain.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Same set of scripts and arguments run; any failure still fails the check with that script's output.
- Concurrency bounded (default `max(1, min(2, availableParallelism() - 1))`, overridable by an environment variable; 1 runs one script at a time). Amended 2026-11-29 under the operator's approval of the coordinator proposal ("Me parece bien tu propuesta"): uncapped (11) and 4-way runs timed out isswf-integrate and isswf-handoff at the 300 s child limit, also on a quiet machine; J003 splits them before the cap rises.
- Final JSON keeps every existing key; per-result values are bounded summaries, not unbounded stdout.
- Measured wall clock before/after on Windows on a quiet machine, at least 2 runs each, recorded in the job evidence. Concurrency 1 is not timed separately: it is the sequential baseline.

### Evidence

- PR #445 merged (55e5fc5e); CI green on Linux and Windows. Reviews [V001](jobs/J001/V001.md) fail on records, [V002](jobs/J001/V002.md) pass.
- Quiet Windows 11, Node 24, sequential full runs: main a995b6b8 1411 s and 1419 s; candidate 835 s and 858 s (about -40 %). Concurrency 4 and 11 time out isswf-integrate and isswf-handoff at the 300 s per-script limit; J003 addresses it.
- Known limit: a timed-out script may leave grandchild git processes running until the pool ends; only after a timeout, which already fails the run.

## J002

- Status: completed
- Objective: The slowest Git-fixture tests build their base repository once and copy it per case instead of re-running `git init`/config/commit per case.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tests/isswf-integrate.mjs`, `tests/isswf-handoff.mjs`, `tests/isswf-verify.mjs` keep every assertion and case; each case still gets an isolated repository.
- Each test's wall-clock time and git spawn count measured before/after on Windows, at least 2 runs each.
- No change under `tools/`.

### Evidence

- PR #446 merged (8dfaf325); CI green. Review [V001](jobs/J002/V001.md) pass; attempt [A001](jobs/J002/A001.md).
- Quiet Windows runs: verify 100/93 s to 83/80 s; integrate 229/206 s to 189/188 s. Git spawns: verify 522 to 410, integrate 363 to 295.
- Known limit: tests/isswf-handoff.mjs left unchanged; the same template gave no measured gain (199/198 s to 197/198 s).

## J003

- Status: pending
- Objective: `tests/isswf-integrate.mjs` and `tests/isswf-handoff.mjs` are split into smaller test files that `check-quality` can schedule in parallel, so no single script sits near the 300 s child timeout and the default concurrency can rise again.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Refine the brief (base main 8dfaf325) and dispatch.

### Acceptance

- Every existing case and assertion is kept, each in exactly one new file; `unrun-tests` and CI still run them all.
- No resulting file exceeds about a third of the current longest script on a quiet Windows run.
- The default concurrency in `check-quality` is re-measured and raised only if a full run passes with no timeout.
- Quiet-machine wall clock before/after, at least 2 runs each.

### Evidence

None.
