# Job brief J003 / r1

## Identity and authorization

- Source: I0084 plan; operator start 2026-12-04; operator decision 2026-12-05 (plan Decisions): the initiative-branch flow is opt-in per initiative, and the default flow stays.
- Authorization: implement and commit on the job branch; the coordinator pushes, opens the PR and merges after a passing review and green CI. Risk MEDIUM-HIGH: `tools/isswf-integrate.mjs` enforces the merge gate. The operator approved this change to it, but only within the opt-in rule below. REVIEW.md, the coordinator skill and the guides are out of scope here; J005 covers them.
- Target base: main at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Tool support for the opt-in initiative-branch flow. A reviewed job of an opted-in initiative is integrated into the initiative branch without its own PR or CI. Its gate is the review, coverage and a job-tier verification stamp. The initiative branch then reaches `main` through one PR, and that PR's CI must pass. See J003 in [plan.md](../../plan.md).

## Scope

- In:
  - **Opt-in marker.** The initiative's `plan.md` holds a line under its header, `Integration: initiative-branch`. The plan parser reads it, and its absence means the current flow. The branch is `initiative/<ID>`, for example `initiative/I0085`. Do not put it under `ci/**`, which triggers push CI.
  - **`isswf-integrate` for an opted-in job.** For a job of an opted-in initiative, `integrate` targets the initiative branch instead of `isswf.baseBranch`. It takes no `--pr`.
    - It requires the same brief, attempt, review and coverage facts.
    - Instead of exact-head CI, it requires a job-tier verification stamp at the job head (`<git common dir>/isswf/verification-stamps/<sha>.json`, as the integration gate reads it).
    - It merges the job branch into the initiative branch with a merge commit, never a rebase or squash, then pushes the initiative branch.
    - It closes the job in the plan on `main`; records stay on `main`, as now.
    - Refusals use the existing JSON shape and name the missing fact.
    - For a job of an initiative that is not opted in, the behavior is unchanged. Prove this with the existing tests unchanged.
  - **The initiative PR.** When the last job of an opted-in initiative is integrated, the initiative branch reaches `main` through one PR. `integrate` (or a sibling subcommand) merges that PR only on green CI at the exact head, with a merge commit (`gh pr merge --merge`), so the reviewed commits stay in `main`'s history. Handoff coverage and the integration gate must accept the result. Check `onlyRecordsOrMainMerges` and `unstampedCommit`, and say in the attempt what changed or why nothing had to.
  - **Late-failure records.** A CI failure on the initiative PR is recorded with the existing `ci-only` miss block (`hasCiOnlyBlock`), so that J004 can count it.
  - **Tests** in `tests/isswf-integrate.mjs` (or a new test with its budget) for:
    - the opted-in success path;
    - refusal without a stamp;
    - the unchanged default path;
    - the initiative PR merge on green CI;
    - refusal on a red or stale head.
  - Keep `verification.json` covers and `test-budgets.json` correct.
- Out:
  - REVIEW.md;
  - `.agents/skills/isswf-coordinator/SKILL.md`;
  - the EN/ES guides beyond one new operations-guide entry for the new `integrate` behavior. That entry is needed so `check-docs` and the CLI reference stay true. Write it in EN and ES.
  - `.github/workflows/**`. PRs whose base is `initiative/**` still trigger `pull_request` CI, but the flow opens no such PR.
  - `isswf.baseBranch` semantics, which stay repository-wide.

## Grounding

- `tools/isswf-integrate.mjs`:
  - `jobState` (lines 114-166): the base comes from `isswf.baseBranch`, the plan is read from `origin/<base>`, and the facts are brief, attempt, review, covered, ciGreen, merged and closed.
  - The CI gate is at lines 152-156.
  - `codeTip`, `hasCiOnlyBlock`.
- `tools/isswf-delivery-core.mjs` (`deriveState`, `refusalFor`).
- `tools/isswf-integration-gate-core.mjs:119-145` (stamp lookup and `unstampedCommit`).
- `tools/isswf-handoff-coverage-core.mjs:51-63` (`onlyRecordsOrMainMerges`, `chainsTo`).
- The existing batched-PR flow, which this formalizes: `docs/en/operations.md`, "Parallel work", step 2, and coordinator SKILL.md:181.
- The fixture in `tests/support/integrate-fixture.mjs`, with a fake `gh`.
- `isswf-verify` writes a job-tier stamp only when the base is the default base (the merge base with `origin/main`) or its ancestor. Stamp the job head on the job branch before integration.

## Pending decisions

- None. The initiative PR uses a merge commit, the records stay on `main`, and the opt-in is a plan line. If the code makes one of these impossible, stop and report instead of choosing another design.

## Methodology considered

- TDD for the integrate paths (RED then GREEN commits).
- isswf-debug only if a coverage or gate interaction surprises you.

## Checks

- The integrate tests;
- `node tests/isswf-handoff.mjs .`;
- `node tests/isswf-integration-gate.mjs .` (if present);
- `node tests/host-portability.mjs .`;
- `node tooling/quality/check-docs.mjs`;
- `git diff --check`;
- ESLint and knip with the CI commands. Run `npm ci --prefix tooling/quality --ignore-scripts` in the worktree first.
- `node tools/check-budgets.mjs` if it exists.
- Mind the per-test spawn budget.
- Windows: use no POSIX-only path handling; the CI matrix runs windows.
