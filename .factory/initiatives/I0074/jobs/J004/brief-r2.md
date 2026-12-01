# Job brief J004 / r2

## Identity and authorization

- Source: I0074 J001/J003/J005 measurements; operator report of 10+ min on their Windows machine.
- Trusted reference: operator decision 2026-12-01: "deja un Job para la prueba en Windows"; r2 adds the comparison data for an agent on that machine.
- Project: the isSWF checkout on the operator's Windows machine, on current main.
- Authorizes: running the commands below, reading the outputs and writing a report. No code edits, commits, pushes, Defender changes or installs other than `npm ci --prefix tooling/quality --ignore-scripts`. The optional Defender run needs the operator to set the exclusions.

## Objective

Explain why check-quality takes 10+ min on this machine against about 4.5 min on windows-latest, naming the cause or the next discriminating probe.

## Steps

1. From the repository root in PowerShell, on main at or after f7eb0e35cd0ef57014ae4e8d4c49abaf48deaa0e:

   ```powershell
   git pull
   npm ci --prefix tooling/quality --ignore-scripts
   $env:ISSWF_CHECK_BUDGETS = 'off'
   1..3 | ForEach-Object {
     $t = Measure-Command { node tools/check-quality.mjs > "check-quality-$_.json" 2> "check-quality-$_.err.txt" }
     "run $_ : $([int]$t.TotalSeconds) s, exit $LASTEXITCODE"
   }
   "$((Get-CimInstance Win32_Processor).Name), $([Environment]::ProcessorCount) CPU, $([int]((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1MB)) MB, Node $(node -v), $(git --version), $(git rev-parse HEAD)"
   (Get-MpComputerStatus).RealTimeProtectionEnabled
   ```

   `ISSWF_CHECK_BUDGETS=off` turns budget overruns into warnings so each PASS run prints its `scripts` JSON (ms and spawns per test). A failing run prints no JSON; keep its `.err.txt`.
2. Compare each run's `scripts` with the baseline below: per script, local mean ms / baseline ms, and ms per spawn. Also compare the total wall-clock.
3. Read the pattern:
   - Every script slower by a similar factor, and ms per spawn well above the runner's: process start cost (antivirus scanning, slow disk, CPU power plan).
   - A few scripts far slower than the rest: those scripts' own work (name them).
   - Total far above the sum of per-script times divided by the runner's parallelism (about 3): fewer parallel slots (check `[Environment]::ProcessorCount`).
4. Optional discriminating run, only if the operator sets Defender exclusions for the repository folder and `%TEMP%`: repeat step 1 once and compare.

## Baseline (windows-latest, run 46586028042 at 6f389489162b70040a724709a44099be0ee0f277)

- Machine: AMD EPYC 9V74, 4 CPU, 16 GB, Windows 10.0.26100, Node v24.22.3, Git 2.56.1.windows.1, default concurrency, Defender as on GitHub's image.
- Total wall-clock: 258.1 s, 275.0 s, 252.0 s; 94 scripts; about 3 scripts in parallel on average.
- Full per-script data: `gh run download 46586028042 -R iseoane/isSWF` (run-N.json `scripts`).
- Slowest scripts, mean seconds and spawns per run:

| Script | Mean s | Spawns |
| --- | --- | --- |
| tests/release-package.mjs | 77 | 377 |
| tests/bun-release.mjs | 57 | 81 |
| tests/isswf-verify.mjs | 37 | 426 |
| tests/isswf-integration-gate.mjs | 28 | 413 |
| tests/isswf-integrate.mjs | 27 | 217 |
| tests/isswf-integrate-refusals-ci.mjs | 26 | 255 |
| tests/isswf-integrate-recovery.mjs | 26 | 215 |
| tests/isswf-integration-gate-pi.mjs | 26 | 378 |
| tests/isswf-handoff-coverage.mjs | 25 | 406 |
| tests/isswf-integrate-refusals-state.mjs | 23 | 235 |
| tests/isswf-handoff-coverage-ranges.mjs | 23 | 302 |
| tests/isswf-integration-gate-config.mjs | 21 | 316 |
| tests/isswf-branch-guard.mjs | 21 | 399 |
| tests/isswf-records-push-guard.mjs | 21 | 305 |
| tests/isswf-handoff-coverage-merges.mjs | 20 | 283 |

- bun-release runs only when Bun is on PATH; without Bun it is skipped, so exclude it from the comparison.

## Report

Return to the operator, for the coordinator: the machine line, Defender state, the three totals and exit codes, a table of the 15 scripts above (baseline s, local mean s, ratio, local ms per spawn), any script with a ratio far from the median, the reading from step 3 with its evidence, any failure text, and the next probe if inconclusive. Keep the JSON files; the coordinator records the result in plan.md J004.

## Acceptance

See plan.md J004 Acceptance.

A next step is a proposal, not an execution grant.
