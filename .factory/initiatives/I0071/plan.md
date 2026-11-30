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

- Status: completed
- Objective: `tests/isswf-integrate.mjs` and `tests/isswf-handoff.mjs` are split into smaller test files that `check-quality` can schedule in parallel, so no single script sits near the 300 s child timeout and the default concurrency can rise again.
- Depends on: J001, J002
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Every existing case and assertion is kept, each in exactly one new file; `unrun-tests` and CI still run them all.
- No resulting file exceeds about a third of the current longest script on a quiet Windows run.
- The default concurrency in `check-quality` is re-measured and raised only if a full run passes with no timeout.
- Quiet-machine wall clock before/after, at least 2 runs each.

### Evidence

- PR #447 merged (1befdbbe); CI green on Linux and Windows at d18b5326. Reviews [V001](jobs/J003/V001.md) fail (unused exports, newline), [V002](jobs/J003/V002.md) pass, [V003](jobs/J003/V003.md) pass; attempts [A001](jobs/J003/A001.md), [A002](jobs/J003/A002.md).
- Quiet Windows: split files 31-56 s each (originals 192 s and 201 s). Full check at cap 4: 631 s and 649 s; against the J001 head at cap 2 (835/858 s) this covers J002 and J003 together.
- Scope widened by the coordinator: tests/token-native-auto-pi.mjs waited a fixed 25 ms and failed CI under the parallel gate; it now waits for the settled outcome (V003).
- Known limit: a failing lifecycle assertion in isswf-integrate.mjs leaves its temp dir.

## J004

- Status: completed
- Objective: `check-quality` reports each script's wall-clock time and process-spawn count, and fails when a script exceeds its committed spawn budget or nears its per-script timeout, so slow tests cannot creep back unnoticed.
- Depends on: J003
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Per-script time and spawn count appear in the final JSON.
- A committed budget file (spawns per script) is enforced: exceeding it by more than a small tolerance fails with the script name, the count and the budget; lowering it is a one-line change.
- A script above 50 % of its per-script timeout is reported; above 80 % fails, on each platform's own timeout.
- Counting adds no meaningful time (measured).

### Evidence

- PR #448 merged (2e89cb29); CI green on Linux and Windows at ac874f0c. Reviews [V001](jobs/J004/V001.md) fail (Windows-only budgets, history-dependent coverage count), [V002](jobs/J004/V002.md) pass, [V003](jobs/J004/V003.md) pass; attempts [A001](jobs/J004/A001.md), [A002](jobs/J004/A002.md).
- Windows full check PASS 675 s; counting overhead about 19 s (3 %): 661/661 s against 641/643 s at the base. Negative control produced the named budget failure.
- Per-platform budgets from Linux CI run 46317273760. Raised Windows timeouts (integration-gate 450 s, release-package 900 s) are tied to J005.
- Slowest on Windows: release-package ~470 s, integration-gate ~255 s, record-new ~165 s, verify ~140 s, plan-commit-guard ~110 s.

## J005

- Status: completed
- Objective: The next slowest scripts (initially `release-package`, `isswf-integration-gate`, `isswf-record-new`, `isswf-verify` and the guard tests, re-ranked with J004's report) are split like J003 so the full check approaches its parallel ceiling. Where a split brings a script back under 80 % of its default timeout, J004's raised Windows timeouts (integration-gate 450 s, release-package 900 s) return to 300 s and 600 s.
- Depends on: J004
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Every case and assertion kept in exactly one file; budgets updated.
- Quiet-machine full-run wall clock before/after, at least 2 runs each, against the J004 head.

### Evidence

- PR #449 merged (a3ec9ce6); CI green on Linux and Windows at 141eb11e. Reviews [V001](jobs/J005/V001.md) fail, [V002](jobs/J005/V002.md) pass; attempts [A001](jobs/J005/A001.md), [A002](jobs/J005/A002.md), [A003](jobs/J005/A003.md).
- Windows full check: 654 s and 661 s against 661/675 s at the J004 head. Every split file back on 300 s; release-package kept whole with 900 s (a split added 176 s of script time).
- Known limit, objective clause not met: the check does not approach its parallel ceiling. At cap 4 it is bound by total script time (about 2600 s), which splitting cannot lower; J006 targets that.

## J006

- Status: completed
- Objective: Tests that exercise logic through a `node tools/x.mjs` subprocess per case call the exported core in process instead, keeping one or two real CLI runs per tool.
- Depends on: J005
- Brief: [brief-r2.md](jobs/J006/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each tool keeps at least one end-to-end CLI case; the cases moved in process assert the same results.
- Spawn budgets lowered to the new counts; quiet-machine before/after, at least 2 runs each.

### Evidence

- PR #450 merged (1dc82924); CI green on Linux and Windows at 0d883a51. Reviews [V001](jobs/J006/V001.md) fail, [V002](jobs/J006/V002.md) pass; attempts [A001](jobs/J006/A001.md), [A002](jobs/J006/A002.md).
- Alternating quiet Windows full runs: base 534f7be4 663/645 s, candidate 17bf9246 621/623 s (about 32 s, 5 %). Counted spawns 8972 to 8717; about 335 Node tool spawns removed.
- Remaining time is mostly git spawns and release-package (about 460-480 s alone).
