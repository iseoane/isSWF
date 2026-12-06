# Measured check memory and a machine-wide admission limit

This report measures what one isSWF check run costs on a Linux machine, explains how several parallel jobs add up, compares three ways to bound them, and recommends one. It is evidence for a follow-up implementation job; nothing here changes the tooling.

## Machine and revision

| Item | Value |
| --- | --- |
| Kernel | Linux |
| Logical CPUs (`nproc`) | 4 |
| Memory | 15,753 MiB total, 31,510 MiB swap |
| Node.js | v26.12.0 |
| Checkout | `/home/iseoane/Work/isSWF-worktrees/i0083-j001`, branch `i0083-j001` |
| Commit measured | `2d2289cb8f40e4cbf94edeea4af2b9697885e336` |

`/usr/bin/time -v` is not installed here. Each command instead ran under a sampler that started it, then every 100 ms summed the RSS of every process in its tree (`ps -eo pid=,ppid=,rss=`) and recorded the peak tree total, the largest single process, the peak process count, the wall time and the exit status. Values are therefore sampled, not exact kernel maxima. `ps` reports RSS in kB, and the table converts it to MiB by dividing by 1024.

## Measurements

`isswf-verify --tier job` narrows its checks to changed paths. At this commit the branch only adds this report, so that command selected no job check. To measure the tier's full load, the run below passes `--base f60e7b0a89b1eef3df52a6453542799008a3ed89`, where every job check has a changed path; the command and flags are otherwise unchanged.

| Run | Wall time | Peak tree RSS (MiB) | Largest process (MiB) | Peak processes |
| --- | ---: | ---: | ---: | ---: |
| `node tools/isswf-verify.mjs --project <checkout> --tier job` (default base, nothing selected) | 0 s | 7.9 | 7.9 | 1 |
| `node tools/isswf-verify.mjs --project <checkout> --tier job --base f60e7b0a89b1eef3df52a6453542799008a3ed89` | 34 s | 934 | 271 | 16 |
| `node tools/check-quality.mjs` | 61 s | 1,055 | 387 | 11 |
| `node tests/bun-release.mjs` (alone) | 25 s | 842 | 392 | 6 |
| `node tests/release-package.mjs` (alone) | 10 s | 268 | 143 | 4 |
| `node tests/git-evidence-mcp.mjs` (alone) | 10 s | 187 | 66 | 3 |

The three test scripts are the slowest ones in that `check-quality` run: 31.5 s, 13.7 s and 11.8 s. Run alone they take 25 s, 10 s and 10 s, so overlapping three of them inflates each by roughly a quarter. `tests/bun-release.mjs` compiles a real Bun artifact and dominates both memory and time; a machine without Bun skips that artifact check. The budget table (`tooling/quality/test-budgets.json`, for example 492 s for `tests/isswf-integration-gate.mjs`) records timeout ceilings, not observed durations: that script finished in about 1 s.

Two conclusions matter for the limit. A full `check-quality` costs about 1,055 MiB of tree RSS and 11 processes at its peak, and a job-tier verify costs about 934 MiB and 16 processes. Neither cost is the sum of its parts: each one's peak comes from a handful of overlapping Node and Git processes, and the largest single process stays below 400 MiB.

## How a run creates concurrency today

- `tools/check-quality.mjs` picks `concurrency = min(4, availableParallelism() - 1)`, so 3 here, capped at 4 because 11 scripts at once outran their per-script timeout on Windows. `ISSWF_CHECK_CONCURRENCY` overrides it (1 runs strictly in order). It runs a pool of scripts and a separate pool of `node --check` syntax checks, starts each script with `execFile` after preloading `tooling/quality/spawn-counter.mjs` through `NODE_OPTIONS`, and gives each script a 60 s Linux timeout (its Windows timeout is larger).
- `tools/isswf-verify.mjs` runs `--jobs` checks at once, default `min(4, availableParallelism())`, so 4 here, through `mapLimit`; each check's `timeoutSeconds` comes from the verification file. Checks overlap because they are dominated by process start-up.
- Nothing coordinates between two invocations. Job A's `check-quality` and job B's `check-quality` each take their own 3 scripts, so two parallel jobs already mean up to 6 test scripts and their Git children, and a verify running at the same time adds 4 more checks. For that mix of two `check-quality` runs and one verify the total is 3 + 3 + 4 = 10 concurrent check processes; the figure is an example for that mix, not a bound. Concurrency grows with the number of jobs: N `check-quality` runs contribute up to 3N scripts, each verify in flight adds up to 4 more checks, and nothing caps N.

### Nested runs

One admitted run also contains other runs, in three shapes:

- An initiative-tier or `--record` `isswf-verify` runs the `check-quality` check of `.factory/verification.json` (`cost: initiative`), so its child is a second `tools/check-quality.mjs` pool with its own 3 scripts and 60 s timeouts.
- `tests/check-coverage-mode.mjs` runs `tools/check-quality.mjs` through `execFileSync` to prove a bad `ISSWF_COVERAGE` is rejected before any check runs, so a full check run nests inside a check run.
- `tests/isswf-verify.mjs` and its sibling scripts run the runner that `tests/support/verify-fixture.mjs` names, so a `check-quality` run nests a verify; the measured `tests/isswf-verify.mjs` alone reached 3 processes.

The deepest measured shape is therefore `isswf-verify` → `check-quality` → `tests/isswf-verify.mjs` → `isswf-verify`. A semaphore that admits every process reaching `check-quality` or `isswf-verify` makes each of those descendants a competitor of its own ancestor: with a default of 2 slots, two concurrent initiative-tier verifies would hold one slot each while their nested check runs wait for a third, and a single `check-quality` would hold one slot while its nested children compete for the remaining one. Each of those waits ends at the bounded wait or at a `timeoutSeconds`, so the project's own close verification would fail under exactly the contention the limit exists to manage. That deadlock and timeout outcome is read from the call paths; it was not reproduced.

Admission must therefore belong to the outermost run, not to each process:

- The acquiring run puts a token in the environment of its children (for example `ISSWF_CHECK_ADMISSION=<slot token>`); a run that starts with that token set is already admitted and does not look for a slot.
- An inherited run neither acquires nor releases a slot, and keeps the per-run pool width it computes today.
- Releasing stays with the process that created the slot, so a child that exits leaves the parent's slot in place, and a crash is still recovered through the slot's heartbeat rather than by a descendant.

On a 16 GB machine, two `check-quality` runs plus one verify is roughly 3,044 MiB (3 GiB) of peak tree RSS if their peaks coincide, plus the editors, agent sessions and Git of both hosts. That fits here; it does not fit comfortably on an 8 GB machine, and the present code has no upper bound on the number of parallel jobs. "Claude and Pi" makes this worse because each host has its own session and its own dispatcher, and none of them sees the other's runs.

## The I0070 worker ledger

`tools/isswf-parallel-workers-core.mjs` keeps one JSON entry per open worker under the clone's common Git directory, `<common-git-dir>/isswf/parallel-workers/<token>.json`, and `isswf.maxParallelWorkers` (`git config --local`, default 2) with `isswf.parallelWorkersMode` (`observe` by default, `enforce` optional) is the limit. The store is per clone: every worktree of one clone shares it, and two clones (or two projects) never see each other.

It counts only worker dispatches that the dispatch guard accepted, not check runs. Entries close when the host reports the worker's result; a crash leaves an entry behind, a damaged entry still counts, and recovery is manual through `node <factory-root>/tools/isswf-parallel-workers.mjs list|clear [--token <t>]`. There is no TTL or heartbeat.

## Comparing the three candidate mechanisms

| Mechanism | Effect | Stale recovery | Windows |
| --- | --- | --- | --- |
| Machine-wide lock or semaphore in the user's temp/state directory | One admission point for every check run from every job and host on the machine; a waiting run blocks instead of competing | Each slot records PID and a heartbeat timestamp; a later run reclaims a slot whose PID is gone or whose heartbeat is old | File create/rename and PID liveness (`process.kill(pid, 0)`) exist in Node; the temp directory is per user. Not run on Windows, so lock timing, temp cleanup and cross-session visibility are unknown |
| Reuse the I0070 ledger | One existing concept, config key and clear command; enlarge the store to the user's state directory and add check-run entries | Weak today: no TTL, entries only close on a host event, damaged entries count; needs the same heartbeat before it can admit checks | Same filesystem and Node APIs as today; the ledger has been reviewed for portability but not exercised on Windows, so its behaviour there is unknown |
| Lower per-run concurrency when other runs exist | No new admission; a run that detects others drops to `ISSWF_CHECK_CONCURRENCY=1` and `--jobs 1` | Same detection problem: "others exist" needs a reliable marker with a heartbeat, or runs that died stay counted | Detection by process scan or by a shared file; process enumeration differs on Windows and has no measured result |

The ledger is a good fit for workers because a worker is long-lived and a host reports its end; a check run is short, has no host event, and dies by timeout or crash, which is exactly where the ledger's missing TTL hurts. Reusing it would mean adding the TTL and moving the store out of the clone, i.e. most of the first mechanism's work plus changing an existing contract.

## Recommendation

Adopt a machine-wide semaphore at check admission:

- Store slots under the user's state directory, for example `<state>/isswf/check-runs/<slot>.json`, each holding the PID, host, job, command and a heartbeat timestamp. Take a slot with an exclusive create; a slot whose PID is gone or whose heartbeat is older than a few minutes is reclaimed. `<state>` is the per-user directory `tools/isswf-projects.mjs` already uses for its inventory: `$XDG_STATE_HOME` or `~/.local/state` on Linux, `%LOCALAPPDATA%` on Windows.
- Keep the limit beside the slots in `<state>/isswf/check-runs/config.json` as `{ "schemaVersion": 1, "maxConcurrentCheckRuns": N }`, in the shape the director already uses for its session limit. This file is the machine-wide value and the only one admission reads; it wins over any per-project setup. `isswf-setup` asks for N and writes this file, and its project record only reports the choice, so two projects cannot hold different "machine-wide" limits. Per-run `ISSWF_CHECK_CONCURRENCY` and `--jobs` keep setting the width of a single run, never the number of runs.
- Acquire before `check-quality` and `isswf-verify` start their pools, release on exit and on `SIGINT`/`SIGTERM`, and wait (bounded, with a progress message) when no slot is free. Keep the existing per-run concurrency; the semaphore bounds the number of runs, not the width of each.
- Admit the outermost run only: pass the slot token in the child environment and let a run that already carries it proceed without a slot, as [nested runs](#nested-runs) describes. Without that rule the default of 2 deadlocks the repository's own check runs.
- Default to 2 admitted check runs, matching the existing worker default of 2. An admitted run needs about 1,055 MiB and 11 processes today, so 2 leaves headroom on 8 GB and matches the worker limit the operator already chose.

Suggested jobs:

- **S**: the admission module (slot create, heartbeat, stale reclaim, release signals, the inherited-token check), its unit tests with a temporary state directory, and setup/docs entries for the configurable default of 2 and for `check-runs/config.json` in the user state directory.
- **M**: wire admission into `tools/check-quality.mjs` and `tools/isswf-verify.mjs`, including the waiting message, the inherited-token environment passed to children, a test that a second run waits while the first holds the slot, and a test that a nested run started with the inherited token neither waits nor adds a slot; document the Windows behaviour after a Windows run.

## Unknown and not measured

- Windows: every time, memory and lock result here is Linux only. Process start-up, Git cost, temp-directory behaviour and slot cleanup need a Windows run before promising the same numbers there.
- Machines other than this one: 4 CPUs and 16 GB are not representative of an 8 GB laptop or a 32-core workstation, though RSS per run should scale less than CPU.
- Nested admission: no nested run was executed under a held slot, so the deadlock and timeout outcome above comes from reading the call paths, not from a run.
- Simultaneous peaks of several jobs were not reproduced; the 3,044 MiB figure adds single-run peaks and is an upper bound, not an observation.
- `check-quality` skipped any check that depends on an unavailable tool (for example the host-native delegation check); its measured cost is for the checks that ran here.
