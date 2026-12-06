# I0089: oxlint instead of ESLint

Type: enhancement
Integration: initiative-branch

## Objective and authority

The development lint runs on oxlint instead of ESLint, with the same rules and findings, so every job-tier verify and CI run is faster. Operator request 2026-12-06 ("1 ok"). Runs after I0087. Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06 ("Haría 87 y 89 y luego la retro"): start now under the initiative-branch flow; starting grants the job, the pinned oxlint install and its merges after a passing review and green CI.
- Operator 2026-12-06: replace ESLint with oxlint; knip stays.
- Operator 2026-12-06: accepted the guard message text and AGENTS.md diff, and a recorded deviation for the `lint` check: the verify reads the manifest at the base, which still runs ESLint, so job and initiative verify fail `lint` until main carries the oxlint manifest; substitute evidence is the candidate oxlint argv (exit 0) and green CI.
- Operator 2026-12-06: oxfmt as a formatter goes to future actions, not to this initiative; J001 records it in `docs/en/future-actions.md` and its Spanish mirror.

## J001

- Status: completed
- Objective: `tooling/quality` lints with oxlint using the ten current ESLint rules and options; ESLint is removed from the quality tools; verify, CI and guides en/es use oxlint; the oxfmt proposal is recorded in future actions.
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Before removing ESLint, both linters run on the same tree and their findings match (a seeded unused variable is caught by both); the comparison is in the attempt report
- `tooling/quality/package.json` and its lock pin oxlint; ESLint and its config are gone; the job-tier verify and `.github/workflows/quality.yml` run oxlint on Linux and Windows
- `docs/en|es/development.md` name oxlint; `docs/en|es/future-actions.md` hold the oxfmt proposal (full-repo reformat, run when no branch is open, check its stability first)
- Installing the pinned dependency is granted by starting this job

### Evidence

- PR #508 merged (2a12b1e9) after V001 pass and V002 delta pass (F2-F4 fixed); CI green on Linux and Windows at 8408cc28; lint deviation per operator decision; oxlint pinned at 1.96.0
