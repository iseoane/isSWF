# Job brief J001 / r1

## Identity and authorization

- Source: operator decisions 2026-11-30: "ok apoyate /isswf:isswf-performance" and "Runner Windows de CI".
- Project: /home/iseoane/Work/isSWF
- Authorizes: a manual-only GitHub Actions workflow in a job worktree, its PR under project-setup.md (LOW-risk merge), and coordinator-dispatched runs of it. No change to check-quality behavior, budgets or AGENTS.md.

## Objective

A reproducible Windows baseline of `node tools/check-quality.mjs` naming the scripts and causes that dominate wall-clock time.

## Scope

- Worker: add `.github/workflows/measure-check-quality.yml`, `workflow_dispatch` only (inputs: `runs`, default 3; `concurrency`, optional ISSWF_CHECK_CONCURRENCY), on `windows-latest`, same setup as the Quality platforms job (pinned actions, Node 24, Bun, locked `npm ci --prefix tooling/quality --ignore-scripts`). Each run: record runner OS, CPU count, Node and Git versions, cache state (first vs later run), total wall-clock, and save check-quality's JSON `scripts` (ms, spawns) per run; upload all as one artifact. A failing run is recorded, not hidden. `permissions: contents: read`.
- Documentation of the workflow where CI workflows are described (EN/ES), if such a section exists.
- Coordinator, after merge: dispatch the workflow on main, download artifacts, and write the ranked report (per-script median ms and spawns, critical path under the pool concurrency, limiting work) with a bounded remedy proposal per bottleneck, in the job's attempt record.

## Exclusions

- Optimizing anything; changing check-quality, tests or budgets; running on pull_request or push.

## Acceptance

See plan.md J001 Acceptance.

## Pending decisions

- None.

## Inputs and bases

- Target codebase base: recorded in the dispatch prompt (main head after this brief's commit).
- Runner timings are indicative of the operator's Windows machine, not equal to it.

## Next step

Background worker in /home/iseoane/Work/isSWF-worktrees/i0074-j001 on branch ci/i0074-j001-measure-windows.

A next step is a proposal, not an execution grant.
