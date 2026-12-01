# Job brief J004 / r1

## Identity and authorization

- Source: I0074 J001 baseline; operator report of 10+ min locally.
- Trusted reference: operator decision 2026-12-01: "deja un Job para la prueba en Windows".
- Project: /home/iseoane/Work/isSWF
- Authorizes: the coordinator compares operator-supplied measurements; no edits.

## Objective

Explain why check-quality takes 10+ min on the operator's Windows machine against about 5 min on windows-latest.

## Scope

- The operator runs, from the repository root on current main, in PowerShell:
  `npm ci --prefix tooling/quality --ignore-scripts`, then `$env:ISSWF_CHECK_BUDGETS = 'off'` and three runs of `node tools/check-quality.mjs` timed with Measure-Command, saving stdout as `check-quality-N.json` and stderr as `check-quality-N.err.txt`; plus CPU name, CPU count, Node and Git versions.
- Optional discriminating run: Defender exclusions for the repository and %TEMP%.
- The coordinator compares per-script times with J001's baseline.

## Exclusions

- Code changes; J003 owns the remedy.

## Acceptance

See plan.md J004 Acceptance.

## Pending decisions

- None.

## Inputs and bases

- Baseline: J001 Evidence (run 46517095646).

## Next step

Operator runs the measurement and supplies the files.

A next step is a proposal, not an execution grant.
