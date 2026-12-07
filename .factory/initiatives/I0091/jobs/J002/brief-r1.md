# Job brief J002 / r1

## Identity and authorization

- Source: retrospective `.factory/retrospectives/2026-12-07-i0076.md` P2; operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1").
- Authorization: started; merge into `initiative/I0091` after a passing review and green checks. Risk MEDIUM (isswf-integrate refusal detail and coordinator guidance; no gate, guard or authority behavior changes).
- Target base: `initiative/I0091`; checkpoint is the main commit that starts this job.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: observed friction (I0076 J010): a job branch cut from an initiative branch that lacked a main fix needed main merged in; `isswf-integrate integrate` then refused with `not-covered` naming 52ed4790, a commit already on `origin/main` and reviewed through its own PR, until main was merged into the initiative branch.
  - `tools/isswf-integrate.mjs` (`jobState`, around the `uncovered` detail at line 186): when an uncovered commit is already on the base branch, report it separately (for example `onBase: [...]`) with a `next` hint naming the step: merge the base into the initiative branch, then into the job branch. Do not change which commits count as covered.
  - Coordinator guidance: name "sync the base into the initiative branch before cutting a job branch" where the coordinator skill or its references describe cutting a job branch under the initiative-branch flow (find the exact place; `.agents/skills/isswf-coordinator/` and `docs/en|es/operations.md`). One sentence; do not duplicate.
- Out: coverage rules, the integration gate, the shell guards. If the fix needs any of them, stop and report.

## Checks

- `node tests/isswf-integrate.mjs .`, `node tests/isswf-integrate-initiative.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times. TDD: a failing test for a not-covered commit that is on the base branch.
