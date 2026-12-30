# Audit of the slow tests

J001 of I0144. Measured on 2026-12-30 at 08979283, on the operator's computer: an Intel N100 with 4 cores, Node 26.13.1, with other sessions open. The CI times are of run 52702168608, at 7d71481c. The audit read and ran the tests; it changed none.

## Answer

The slow tests are not surplus: in the expensive parts read, almost every case checks a behavior of its own. The time goes to two other things:

1. The close of an initiative runs 79 of its scripts twice on the same code.
2. The slow scripts start one process after another, and that is most of what they do.

## What runs more than once

**Locally, at the close of an initiative (412 s).** `isswf-verify --tier initiative` runs 96 rows. 79 of them name a script that the row `check-quality` runs again at the end. I0127 J017 removed the same repetition from the job tier and left this one.

The full check alone, in a disposable copy, one run after another:

| `tools/check-quality.mjs` | Time | Scripts over their time limit |
| --- | --- | --- |
| as it is | 297 s | 4 stopped at 60 s, and 1 at 80 % |
| without the scripts that have their own row | 106 s and 84 s | `bun-release` at 94 % in the first run, none in the second |

The computer was busy, so 297 s is above the 200 s of the close of I0143. The five scripts over the limit in the first row are repetitions: `isswf-integrate-initiative`, `isswf-review-prepare`, `isswf-review-prepare-replay`, `isswf-command-guard` and `isswf-flow`. They are also five of the six that failed by time in the first two local checks of I0143. The sixth, `bun-release`, runs only once.

**In CI.** `Portable checks` runs again, on Linux, 30 of the 43 test steps of the Ubuntu side of the platform jobs. Those jobs set `core.autocrlf`, so the runs are not equal. The repetition costs about two minutes of machine and no waiting.

The wait of a pull request is the slowest Windows job: 508 s for `review handoff and preparation` (238 s of review preparation, 171 s of its replay, 79 s of the handoff). The next ones take 407, 380, 348 and 331 s. `Windows tests - tools and records` takes 66 s.

## Each script

Local time is of a run with one other script beside it. "Starts" are the processes that the test itself starts.

| Script | Local | CI Windows | What takes the time | What it detects | Covered elsewhere |
| --- | --- | --- | --- | --- | --- |
| `isswf-dispatch` | 196 s | 285 s | 106 launches through `acpx`, one after another: 144 s | each launch form of the four hosts: arguments, permissions, hooks, records, timeouts, refusals | no; two groups are near repetitions (P4) |
| `isswf-review-prepare` | 69 to 84 s | 238 s | 84 calls of the command: 79 s | refusals, handoff, rounds, delta, record and launch of a review | no |
| `isswf-review-prepare-replay` | 29 s | 171 s | 44 calls of the command: 28 s | the replay of RED and GREEN, stamps, risk floors | no |
| `isswf-integrate-initiative` | 49 to 52 s | 260 s | 3,024 starts, almost all `git`, to build and merge a project for each case | merges, refusals and closes of the initiative flow | the per-job flow has its own scripts |
| `isswf-command-guard` | 41 to 57 s | 55 s | 256 starts of the OpenCode and Codex hooks: 34 s | what the guard refuses, and how each host asks it | no; the hooks check their own decision |
| `bun-release` | 64 s | not seen | `npm pack` and `npm install`: 31 s; the compiled program: 23 s | that the compiled package works and migrates | no |
| `release-package` | 34 s | 70 s | 48 starts of the launcher and 6 builds | that the package installs, migrates and recovers | no |
| `check-test-budgets` | 34 s | not seen | 29 starts of the tool: 21 s; one of the runner: 10 s | that a test over its budget fails | no |
| `isswf-verify` | 31 to 35 s | 60 s | small programs that wait on purpose: 14 s, 6 s of them in one case | order, overlap, limits and refusals of the runner | no |
| `isswf-flow` | 30 s | 184 s | 4,086 starts, almost all `git` | the step that follows from the records | no |
| `state-interruption` | 19 s | 31 s | the launcher and the compiled program | recovery after a killed migration | no |

`isswf-foreign-projects` (16 s) and `isswf-handoff` (13 s) were measured too and need nothing.

## Proposals

Facts are measured above. A number with "about" is an estimate.

### P1. The full check does not repeat, in the same run, a script that already passed

- **Saves:** about 100 to 190 s of the 412 s of each close, and most of the failures by time limit.
- **How:** the runner already hands one check what the earlier ones did (`counts`, I0127 J017). `check-quality` would receive the same list. A script that failed, or that has no result, runs as today. In CI and when run alone, `check-quality` runs everything.
- **Lost:** a second run of 79 scripts on the same code. The full check also looks for files left in the temporary folder; that must move to the first run, or it is lost at the close and stays only in CI.
- **Check:** a fault put on purpose in a script, and a file left behind on purpose, still make the close fail.
- **Size:** M, with a review. Other projects see no change.

### P2. Move the replay script to the Windows job that has room

- **Saves:** about 100 s of the 508 s that each pull request waits. The review job would take about 337 s and `tools and records` about 237 s, so the wait would be the 407 s of the next job.
- **Lost:** nothing on Windows, where the same script runs in another job. On Ubuntu it stays in `Portable checks`, without `core.autocrlf`.
- **Check:** `tests/verification-ci-coverage.mjs` passes, and the times of the first pull request.
- **Size:** S. It changes the workflow.

### P3. Check most decisions of the OpenCode hook without starting a process

- **Saves:** about 25 s of the 41 s of `isswf-command-guard`, and takes it away from its limit. In a full run about 6 s, because four scripts run at once.
- **How:** the decision of the hook becomes a function that the test calls. Each kind of answer keeps one real start: allow, deny, unreadable input and each flag.
- **Lost:** the reading of the flags in each repeated case.
- **Check:** each fault put on purpose in the hook fails the same test before and after.
- **Size:** S. It changes the file of a guard.

### P4. Shorten two groups of `isswf-dispatch`

- **Saves:** about 13 s of 196 s.
- **How:** five valid versions of OpenCode start five complete launches (L1714, 8 s): one launch and four direct checks are enough. The simulated Windows launch of three hosts (L2089, 7 s) is close to the one of L1897, which runs for real in the Windows CI.
- **Lost:** a fault only of Windows in those launches appears in CI and not on Linux.
- **Size:** S. The gain is small.

### Not proposed

- **Remove whole tests:** no script or group was found that another test covers completely.
- **Split `isswf-dispatch` by host:** it would be easier to read (5,056 lines, 133 commits in 60 days), but it moves many lines and does not lower the work of the computer. Better when that code changes for another reason.
- **Remove the Ubuntu repetitions in CI:** they cost no waiting, and they check `core.autocrlf`.
- **Share the project that `isswf-flow` and `isswf-integrate-initiative` build for each case:** it could save many starts, but one case could change another. It needs its own trial.

## Recommendation

P1 and P2. P3 is optional. P4 is not worth a job of its own.

## Limits

- One computer and few repetitions: the times are guides. The two simulated runs differ by 22 s.
- The simulation of P1 skips the repeated scripts without the check of left files, so the real saving can be a little lower.
- What each script detects comes from its comments and the names of its cases, and from the full code only in the expensive parts. No fault was put on purpose to measure it, so "covered elsewhere: no" means that no complete repetition was found.
- `claude plugin test` (74 s in the close) is a check of the host and not a script of `tests/`; it was not opened.
