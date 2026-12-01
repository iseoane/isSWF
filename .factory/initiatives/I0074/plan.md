# I0074: Measure and reduce check-quality wall-clock time on Windows

Type: research

## Objective and authority

`node tools/check-quality.mjs` takes more than 10 minutes on Windows, which makes the per-initiative closing check costly. Measure where the time goes and reduce it without weakening coverage, following the isswf-performance skill. Operator decision 2026-11-30: "ok apoyate /isswf:isswf-performance", after closing I0073 and the v1.11.3 patch release.

## Decisions

- Coordinator decision: J001 only measures (diagnose); the remedy job is planned from its evidence, not before.
- Coordinator decision: no change to the AGENTS.md closing-check rule without an explicit operator decision.
- Operator decision 2026-11-30: measure on a GitHub-hosted Windows runner ("Runner Windows de CI"), through a manual workflow; runner timings are indicative of, not identical to, the operator's machine.

## J001

- Status: completed
- Size: S (measurement and report, no tool behavior)
- Objective: a reproducible Windows baseline of `check-quality` that names the scripts and causes that dominate wall-clock time.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None; report complete. Remedy in J003, local Windows measurement in J004 (operator decision 2026-12-01).

### Acceptance

- At least three full runs on Windows at one recorded head, with machine, Node and Git versions, concurrency and cache state; total wall-clock with spread.
- Per-script time and spawn counts ranked; the top scripts covering most of the critical path identified, with the limiting work (process spawns, git fixtures, release packaging, timeouts) supported by observations.
- A bounded remedy proposal per bottleneck with its expected effect, or an inconclusive result naming the next discriminating probe.

### Evidence

- Measurement workflow merged in PR #461 (41fff63929f7c3d5169e2085242479b3690a9348); first Windows run 46507389726 failed on five tests, fixed by J002.
- Run 46517095646 (2026-11-30) at main b6d8ffa23a468554e248b05815e7e10ad4e9d698, windows-latest 4 vCPU, default concurrency, ISSWF_CHECK_BUDGETS=off: 3/3 PASS; wall-clock 308.6 s, 318.5 s, 301.3 s. 93 scripts, 9723 spawns per run; summed script time 903 s, so about 2.9 scripts run in parallel on average.
- Ranked mean script time (min-max): release-package 130.7 s (123-142, 824 spawns); bun-release 88.2 s (83-97, 621 spawns); isswf-verify 40.5 s; isswf-integrate 32.0 s; isswf-integrate-recovery 31.3 s; integration-gate 27.4 s; integration-gate-pi 27.2 s; branch-guard 25.9 s; records-push-guard 25.0 s; handoff-coverage 24.8 s; integrate-refusals-ci 24.1 s; integration-gate-config 22.6 s.
- Reading: the tail is release-package plus bun-release (both build and install release packages); the rest is spawn-bound Git fixture tests at about 25-40 s each. The runner's 5 min is below the operator's reported 10+ min locally; the local machine was not measured.

## J002

- Status: completed
- Size: S-M (Windows portability of five tests or the code they cover; no behavior change on Linux)
- Objective: `node tools/check-quality.mjs` passes on windows-latest: tests/audit-archive.mjs, tests/bun-release.mjs, tests/initiative-next-action.mjs, tests/issue-intake.mjs and tests/release-package.mjs no longer fail there.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each of the five failures has a stated root cause from evidence (code reading plus a Windows observation), and a fix at that cause; a product-code fix keeps grant/identity guarantees (no weakened matching).
- A dispatch of measure-check-quality.yml on the job branch (runs=1) ends with check-quality PASS on windows-latest; Linux CI passes.
- V002 F6 of J001 is fixed: development.md line 61 (EN/ES) no longer says CI never sets ISSWF_CHECK_BUDGETS.

### Evidence

- PR #462 merged as b6d8ffa23a468554e248b05815e7e10ad4e9d698; Quality CI passed on head 223bafec76e233c524234275255cf5ec08bdd80f.
- Windows runs=1 PASS 320 s (run 46513904868); review V001 pass with S1/S2 known limits. No product code change (A002's tools/isswf.mjs change was disproved by probe run 46512637052 and reverted).

## J003

- Status: completed
- Size: M (test performance; no product behavior change)
- Objective: cut the Windows critical path of check-quality by reducing tests/release-package.mjs (131 s) and tests/bun-release.mjs (88 s) wall-clock without losing coverage.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The limiting work in each of the two tests is identified from measurement (builds, installs, spawns), and the fix targets it: shared or cached builds, fewer spawns, or splitting into scripts that run in parallel.
- Every assertion still runs (coverage unchanged; list any moved assertion); budgets in tooling/quality/test-budgets.json updated to the new values.
- measure-check-quality.yml runs=3 on the job branch: all PASS, and mean total wall-clock and the slowest script both below J001's baseline (309 s; 131 s), stated with spread.
- Linux CI passes.

### Evidence

- PR #464 merged as a383d2841e6843c1ba6a4d2185c82899e498d6be with operator approval 2026-12-01; Quality CI passed on head 52f1f6a8c7171e33c6bfd391cb3dde22550af2ba.
- windows-latest runs=3 (run 46582746346): 3/3 PASS, total 258.5/255.2/276.3 s (baseline 309 s mean); slowest release-package 77.6/70.6/98.9 s (baseline 131 s); spawns release-package 824 to 377, bun-release 621 to 81. Runner speed varies between runs (isswf-verify 26-40 s untouched).
- Review V001: Standards pass, Spec closed by the coordinator with that run; F1 tied to issue #463, F2 (architecture.md ownership map) deferred to the I0074 close.

## J004

- Status: completed
- Size: S (operator-run measurement and comparison)
- Objective: explain why check-quality takes 10+ min on the operator's Windows machine against about 5 min on windows-latest.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None. Cause: Sophos endpoint on-access scanning on the operator's machine (operator decision 2026-12-01). Use WSL (`~/isSWF`) for fast local checks; CI covers native Windows. Sophos exclusions (repository, %TEMP%, node.exe, git.exe) can be requested from IT if native local runs must be faster.

### Acceptance

- Three local runs with machine, CPU count, Node and Git versions; per-script comparison with J001; a stated cause (for example antivirus, disk, CPU) supported by a discriminating run, or an inconclusive result naming the next probe.

### Evidence

- 2026-12-01 local runs at f49d63c9ab3405fc74190d06ab2dfcfab1697c21: AMD Ryzen 5 5500U, 12 CPU, 15694 MB, Node v26.12.1, Git 2.56.0.windows.4, default concurrency, ISSWF_CHECK_BUDGETS=off, Bun absent (bun-release skipped). Defender real-time protection off; Sophos endpoint active (operator).
- Totals: 813 s, 758 s, 776 s, all exit 0 (baseline 258/275/252 s, about 3.0x). 94 scripts, 8673 spawns per run; summed script time 3188/2957/3056 s, so about 3.9 scripts in parallel: parallelism is not the limit.
- Top 14 baseline scripts are all 3.7x-5.8x slower (median 4.3x), no outlier except release-package (5.8x, 1175 ms/spawn vs 204). Mean ms per spawn 340-367 locally vs about 53-124 on the runner.
- Reading: uniform slowdown with ms per spawn about 4x the runner's points to per-process start cost; with Defender off and Sophos active, on-access scanning is the likely cause. Not yet confirmed by a discriminating run.
- 2026-12-01 WSL2 (Debian, same machine, clone in ~/isSWF at 1f86bfec, Node v24.22.3, Git 2.47.3, Bun present): 58 s, 54 s, 55 s, all exit 0; 8710 spawns, 22-23 ms per spawn (vs about 350 on native Windows); bun-release 31-33 s; top scripts 0.10x-0.36x the windows-latest baseline. This shows the cost is Windows process start on this machine, not the tests' own work. It does not by itself separate Sophos from Windows process cost; the comparison with windows-latest (about 260 s on 4 CPU without Sophos vs about 780 s here on 12 CPU) attributes the local surplus to this machine, with Sophos the only identified difference.
- 2026-12-01 operator decision: "ok cierra documentando, la causa de sophos antivirus". J004 closes with Sophos on-access scanning as the stated cause, supported by the uniform per-spawn slowdown, Defender off, the windows-latest comparison and the WSL run; a native run with Sophos exclusions was not performed.


## J005

- Status: completed
- Size: S (one product function plus tests)
- Objective: Windows process identity lookup in tools/isswf.mjs no longer fails under load, and its error names the cause (issue #463).
- Depends on: J003
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The PowerShell lookup timeout is long enough for a loaded machine (60 s), and a failure message distinguishes timeout, spawn error, non-zero exit (with bounded stderr) and invalid output.
- The PID plus creation-time plus boot-time binding and ceased()'s fail-closed behavior are unchanged; a test covers the new error causes where it can run.
- measure-check-quality.yml runs=3 on the job branch passes on windows-latest; Linux CI passes; the operator approves the merge.

### Evidence

- PR #465 merged as f7eb0e35cd0ef57014ae4e8d4c49abaf48deaa0e with operator approval 2026-12-01; Quality CI passed on head a1293c944c56fa8270734d52cfc4f9a37c3c0c00; closes #463.
- windows-latest runs=3 (run 46586028042): 3/3 PASS (258.1, 275.0, 252.0 s).
- Review V001: Standards pass; known limits: ENOBUFS labelled spawn failed (code named), unparsable branch untested, recovery refusals keep the generic message.
