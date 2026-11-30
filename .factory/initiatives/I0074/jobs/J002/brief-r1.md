# Job brief J002 / r1

## Identity and authorization

- Source: I0074 J001 evidence (plan.md), run https://github.com/iseoane/isSWF/actions/runs/46507389726.
- Trusted reference: operator decision 2026-11-30: "Arreglar los 5 tests".
- Project: /home/iseoane/Work/isSWF
- Authorizes: edits and commits in a job worktree; the coordinator pushes, dispatches the manual measurement workflow on the job branch, opens the PR and merges under project-setup.md (LOW risk only; grant/identity code changes are not LOW and need the operator).

## Objective

check-quality passes on windows-latest; the five failing tests stop failing there for a cause-level reason.

## Scope

- Diagnose each failure (use /home/iseoane/Work/isSWF/.agents/skills/isswf-debug/SKILL.md). Failure texts from run 46507389726:
  - tests/audit-archive.mjs:109 "Missing expected rejection" (/No automatic retry or rollback/).
  - tests/bun-release.mjs: compiled `isswf.exe inspect --project <C:\Users\RUNNER~1\...\project spaces ñ> --store ...` failed.
  - tests/initiative-next-action.mjs: "matching trusted plan-only grant required".
  - tests/issue-intake.mjs:25/45: "matching explicit prepare-only grant required".
  - tests/release-package.mjs: strict equality assertion.
- Leading hypothesis (unconfirmed): 8.3 short temp paths (RUNNER~1) from os.tmpdir() vs long paths from realpath/Git in grant `project` matching. I0073 J002 fixed the same class in a test fixture with realpathSync.native.
- Prefer test-fixture fixes when the product behavior is correct for real (long-name) paths; if product code mismatches equivalent paths, fix it without weakening matching and flag it.
- Fix docs/en and docs/es development.md line 61 (J001 V002 F6).

## Exclusions

- Performance changes, budget changes, the measurement workflow.

## Acceptance

See plan.md J002 Acceptance.

## Pending decisions

- None.

## Inputs and bases

- Target codebase base: given in the dispatch prompt.
- The worker runs on Linux and cannot observe Windows; the coordinator dispatches `gh workflow run measure-check-quality.yml --ref <branch> -f runs=1` and relays results.

## Next step

Background worker in /home/iseoane/Work/isSWF-worktrees/i0074-j002 on branch fix/i0074-j002-windows-tests.

A next step is a proposal, not an execution grant.
