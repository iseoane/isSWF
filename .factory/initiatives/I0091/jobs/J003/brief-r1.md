# Job brief J003 / r1

## Identity and authorization

- Source: retrospective `.factory/retrospectives/2026-12-07-i0076.md` P3; operator 2026-12-07 ("Todas y acepto identificadores de hallazgo con guion, como R3-1").
- Authorization: started; merge into `initiative/I0091` after a passing review and green checks. Risk MEDIUM (CI workflow change; may need a new dependency or prove infeasible).
- Target base: `initiative/I0091`; checkpoint is the main commit that starts this job.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `claude plugin test .` runs the hook tests in `hooks/*.test.tsx`; CI (`.github/workflows/quality.yml`) never runs it, so three failures sat unseen for several jobs (I0076 J010). Find whether CI can run it: which binary and version it needs, whether it needs authentication or network beyond installing the CLI, and how long it takes. Prefer the smallest step on Linux (and Windows if it works there the same way).
  - If feasible: add the CI step, pinned to a version, and list it in `docs/en|es/development.md` "Quality checks".
  - If not feasible: record in `docs/en|es/development.md` why, and the local command that replaces it (`claude plugin test .`) and when to run it (any change under `hooks/`).
- Out: changing the hook tests themselves; adding a model call or secret to CI. A step needing a secret or a paid API is not feasible here: record it and stop.

## Checks

- The CI run of the job's candidate (observed by the coordinator) or the documented reason; `node tooling/quality/check-docs.mjs`; `git diff --check <base> HEAD`; record wall-clock times and observed versions.
