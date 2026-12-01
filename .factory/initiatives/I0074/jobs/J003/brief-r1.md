# Job brief J003 / r1

## Identity and authorization

- Source: I0074 J001 baseline (plan.md Evidence, run https://github.com/iseoane/isSWF/actions/runs/46517095646).
- Trusted reference: operator decision 2026-12-01: "haz las correcciones que proponías y deja un Job para la prueba en Windows".
- Project: /home/iseoane/Work/isSWF
- Authorizes: edits and commits in a job worktree; the coordinator pushes, dispatches measure-check-quality.yml on the job branch, opens the PR and merges under project-setup.md (LOW risk: tests and budgets only).

## Objective

Reduce the wall-clock of tests/release-package.mjs and tests/bun-release.mjs on Windows without losing coverage.

## Scope

- Use .agents/skills/isswf-performance/SKILL.md: measure first (Linux timings per phase are a valid proxy for structure; spawns per phase), name the limiting work, then change it.
- Candidate remedies: build each release package once and share it across cases; avoid repeated npm installs; cut redundant spawns; split a test into independently runnable scripts so check-quality runs them in parallel.
- Update tooling/quality/test-budgets.json for changed or new scripts; keep tests/unrun-tests.mjs and tests/ci-minutes.mjs passing.
- No change to tools/ product behavior. If a product change looks necessary, stop and report.

## Exclusions

- Other tests, the measurement workflow, check-quality's scheduler.

## Acceptance

See plan.md J003 Acceptance.

## Pending decisions

- None.

## Inputs and bases

- Target codebase base: given in the dispatch prompt.
- The worker runs on Linux; the coordinator runs the Windows measurement (runs=3) and relays results.

## Next step

Background worker in /home/iseoane/Work/isSWF-worktrees/i0074-j003 on branch perf/i0074-j003-release-tests.

A next step is a proposal, not an execution grant.
