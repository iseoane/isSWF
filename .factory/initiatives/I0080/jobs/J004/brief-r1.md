# Job brief J004 / r1

## Identity and authorization

- Source: I0080 plan, J004. Integration-gate observe warnings were seen on every push after a review (I0084 J002/J003, 2026-12-05).
- Authorization: operator start of I0080 on 2026-12-05 ("adelante, coordinador te dejo al mando"); it grants all I0080 jobs and their integration after a passing review. The writer implements and commits on the job branch only. The coordinator integrates into `initiative/I0080` (opt-in initiative-branch flow), so there is no per-job PR.
- Target base: main at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See J004 in [plan.md](../../plan.md). After a recorded passing review covers the pushed commits, and a job-tier verification stamp exists for the reviewed candidate's code commit, the integration gate does not flag that push as unreviewed or unstamped. The observed case is records-only commits after the candidate, such as review records and the attempt's candidate field.

## Scope

- In: `tools/isswf-integration-gate-core.mjs` (`unstampedCommit` lines 126-141, `unreviewedCommits` 185+); the reuse of `tools/isswf-handoff-coverage-core.mjs`; and tests in `tests/isswf-integration-gate.mjs`.
- Out: enforce-mode default, grant reading, workflows.

## Grounding

- The 2026-12-05 observe warning on push said "No verification stamp for git push: 7cec4de" even though the reviewed candidate's code commit was stamped. Reproduce the case first, then fix the cause.
- Error strings are at lines 174-175.

## Checks

- the focused tests of the changed tool;
- `node tooling/quality/check-docs.mjs` and `git diff --check`;
- ESLint and knip with the CI commands (`npm ci --prefix tooling/quality --ignore-scripts` first);
- `node tools/isswf-verify.mjs --project <worktree> --tier job` at the final code commit, which writes the job-tier stamp integration needs;
- `.factory/verification.json` covers and `tooling/quality/test-budgets.json` kept correct. Run no POSIX-only path handling, because the CI matrix runs windows.

## Methodology considered

- TDD: RED commit (failing behavioral test alone), then GREEN.
