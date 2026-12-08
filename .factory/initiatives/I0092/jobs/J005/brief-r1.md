# Job brief J005 / r1

## Identity and authorization

- Source and authorization: operator 2026-12-08 request (initiative approved, irreversible steps pre-authorized, per-job PRs, extra review rounds granted). Records never name the company account or domain.
- The operator is the verifier.

## Objective

See J005 in [plan.md](../../plan.md).

## Scope

1. Ask the operator to:
   - review Pages and the Claude marketplace sources, which depend on the repository name and are refetched over unrelated history;
   - reconfigure git and gh on other machines;
   - re-clone, and remove and re-add marketplace and Pi package sources cloned from the old repository;
   - note consumer projects pinned to old SHAs;
   - grant the `delete_repo` gh scope (`gh auth refresh -s delete_repo`).
2. After the operator confirms, delete `iseoane/isSWF-legacy`.
3. Run the close verification and close the initiative.
