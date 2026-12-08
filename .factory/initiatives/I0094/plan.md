# I0094: Job-tier verification runs the global test checks

Type: enhancement

Integration: per-job-pr

## Objective and authority

CI repeatedly found defects that only the full quality run sees: I0093 J002 and J007 exceeded their spawn budgets (`tools/check-test-budgets.mjs`) and J003 created a raw fixture repository (`tests/fixture-repositories.mjs`), each after the job's focused checks and reviews passed. When a job's diff touches `tests/`, the job-tier verification (`tools/isswf-verify.mjs --tier job`) runs those global test checks, so the defect is caught before the first review. Operator 2026-12-08: "Añadelo en otra iniciativa". Not started: it waits for the operator's start.

## Decisions

- None yet.

## J001

- Status: pending
- Size: S
- Objective: `isswf-verify --tier job` selects `node tools/check-test-budgets.mjs` and `node tests/fixture-repositories.mjs .` whenever the diff changes a path under `tests/`.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Write the brief when the operator starts the initiative.

### Acceptance

- A diff that changes `tests/` selects both checks in the job tier, and a diff that does not leaves the selection unchanged; the selection is derived from the verification manifest, not hard-coded in prose; tests cover both cases on Linux and Windows CI; `docs/en/development.md` and its Spanish mirror describe it.

## Proposals

- None.
