# Job brief J003 / r2

## Identity and authorization

- Source: I0080 plan, J003. The operator started I0080 on 2026-12-05. The rule restates operator decisions of 2026-12-03 and 2026-12-04, already in plan Decisions and REVIEW.md "Always needs a person" (PR #479).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator integrates the job into `initiative/I0080` after a passing review and a job-tier stamp. J003 is the last job, so the coordinator then opens the initiative PR.
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change. The rule describes coordinator conduct and enforces nothing.
- Target base: `origin/initiative/I0080` after J002 is integrated (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Supersedes brief-r1.md (adds the J002 V002 follow-ups).
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See J003 and its acceptance in [plan.md](../../plan.md). An operator start that names an initiative grants all its jobs, through brief, dispatch, review, corrections and integration, without asking per job. A start that names one job grants only that job.

## Scope

- In:
  - **The rule, stated once.** Put it in the coordinator backbone (`.agents/skills/isswf-coordinator/SKILL.md`) or in the stage reference that owns authorization, as J002 left them. It must:
    - distinguish an initiative start from a job start;
    - list the only stops inside a started initiative: product decisions, real blockers, paths REVIEW.md marks as needing a person beyond the start's approval, and the changes the operator reserves (REVIEW.md, grant and authority code, feature-delivery.md, the release procedure, publications);
    - say that answering a design question or asking for a brief is not a start.
  - **Guides.** Make the EN and ES guides that describe starting work match it.
  - **Spawn budget (coordinator addition).** At the initiative tip, `node tools/check-quality.mjs` fails because `tests/isswf-integration-gate.mjs` used 492 spawns against a budget of 413, after J004. Measure the count and set the budget in `tooling/quality/test-budgets.json`, so that the initiative PR's CI can pass.
  - **J002 review follow-ups (coordinator addition).** From J002 V002: F6, in `tests/coordinator-split.mjs` turn `INTENTIONALLY_REMOVED` into an original-to-replacement map that asserts each replacement is present, and keep a separate true-removal list; F7, align the reading-condition prefaces of `references/review-dispatch.md`, `issues.md` and `records.md` with the backbone triggers, and use one scope ("remote tracking operation") in both backbone lines that open `issues.md`.
- Out:
  - any guard or tool change;
  - the director skill;
  - other jobs' scope.

## Grounding

- REVIEW.md "Always needs a person" paragraph 2.
- `.agents/roles/references/feature-delivery.md`. Read it, but do not edit it.
- J002's backbone and its authorization reference.
- `docs/en/` and `docs/es/` pages found by searching for "start", "grant" and "initiative".

## Pending decisions

- None.

## Methodology considered

- isswf-writing (agent audience for the skill, human audience for the guides): selected.
- TDD: not selected (text only). If a test asserts coordinator text, update it.

## Checks

- `node tooling/quality/check-docs.mjs`
- `git diff --check`
- `node tests/coordinator-split.mjs .`
- `node tools/check-quality.mjs` (it must pass at the final head, because the initiative PR follows)
- `node tools/isswf-verify.mjs --tier job` on the clean final code head
