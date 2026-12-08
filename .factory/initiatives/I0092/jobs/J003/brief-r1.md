# Job brief J003 / r1

## Identity and authorization

- Source and authorization: operator 2026-12-08 request (initiative approved, irreversible steps pre-authorized, per-job PRs, extra review rounds granted). Records never name the company account or domain.
- Target: a fresh clone of the frozen `main` SHA recorded after J002 merges, in the scratchpad. Risk HIGH, mitigated: nothing is published in this job.

## Objective

See J003 in [plan.md](../../plan.md).

## Scope

- In:
  - A mirror clone of the frozen state.
  - `git filter-repo --mailmap <scratchpad file>`, with a message callback that rewrites trailers when any trailer has a company email.
  - Tag rewriting, where filter-repo rewrites annotated tags.
  - The commit map and ref map are copied to the backup.
- Verification:
  - Per ref, `rev-parse <ref>^{tree}` equals the original.
  - Commit counts match for `--all`.
  - A search of every author, committer, tagger, message and blob for the account and the domain returns 0.
  - `node tools/check-quality.mjs`, `isswf-status` and the record check pass on the rewritten clone.
- Out: publication (J004).

## Methodology considered

- execution principles: selected, because the rewrite is a migration. It keeps the original, verifies before publishing and keeps the SHA map.
