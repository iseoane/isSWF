# Job brief J005 / r1

## Identity and authorization

- Source: I0084 plan, J005. The operator started I0084 on 2026-12-04. On 2026-12-05 the operator decided (plan Decisions) that the initiative-branch flow is opt-in and that REVIEW.md gets one sentence.
- Authorization:
  - The writer may edit the files named under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - The REVIEW.md sentence is operator-approved by the 2026-12-05 decision. No other REVIEW.md change is authorized.
- Target base: main at dispatch (full SHA in the dispatch record).
- Correction budget: 1 cycle.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Document the opt-in initiative-branch flow that J003 (PR #484) implemented. The documents must say three things:

- The default flow is unchanged.
- An opted-in initiative merges its reviewed jobs into `initiative/<ID>` after review, coverage and a job-tier stamp, with no per-job PR or CI.
- CI runs on the one initiative PR to main.

## Scope

- In:
  - **REVIEW.md.** Add one sentence under "Always needs a person". For an initiative that opts in with `Integration: initiative-branch`, a job merges into the initiative branch after a passing review and a job-tier verification stamp, and green CI is required on the initiative PR to main.
  - **`.agents/skills/isswf-coordinator/SKILL.md`.** Next to the Parallel work paragraph, add a short description of the opt-in flow and its rules:
    - when to opt in;
    - `isswf-integrate` without `--pr` for opted-in jobs;
    - for the last job, the integrate tool refuses with `initiative-close-required`, so the coordinator closes that job by hand and brings the job folder to main;
    - `isswf-integrate initiative` merges the initiative PR;
    - CI misses are recorded in `<initiative>/ci-misses.md`;
    - review coverage is enforced per job when the job is integrated;
    - known limit: editing a closed job's records on main afterwards conflicts with the initiative PR.
  - **EN/ES guides.**
    - `docs/en/development.md` and `docs/es/development.md`: one paragraph in "Quality checks" saying that an opted-in initiative skips per-job CI, and pointing to the operations section that J003 added.
    - The operations sections (EN/ES) need only the known-limit sentence above, if they lack it.
- Out: code, tests and workflows.

## Grounding

- `docs/en/operations.md`, section "Initiative-branch integration (opt-in)" (J003); `docs/es/operations.md`, its mirror.
- `tools/isswf-integrate.mjs` (J003): the refusal codes and the `initiative` subcommand.
- V003 of J003: findings F8 (residual) and F12.

## Pending decisions

- None.

## Checks

- `node tooling/quality/check-docs.mjs`
- `git diff --check`
- The skill tests that read the coordinator SKILL.md (`node tools/check-quality.mjs` selects them).
