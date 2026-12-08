# Job brief J001 / r1

## Identity and authorization

- Source and authorization: operator 2026-12-08 request (initiative approved, irreversible steps pre-authorized, per-job PRs, extra review rounds granted). Records never name the company account or domain.
- Target base: `main`. Risk LOW (backup is read-only; the link change is text only).

## Objective

See J001 in [plan.md](../../plan.md).

## Scope

- In: `git clone --mirror` and a `gh api` dump into `~/Work/isSWF-backup-20261208`. The inventory of company-identity occurrences (authors, committers, taggers, trailers, messages, files and all historical blobs) goes into that directory, never into the repository. Links to `github.com/iseoane/isSWF/(pull|issues)/N` in tracked files become plain text, "PR #N (previous repository)" or "issue #N (previous repository)".
- Out: bare `#N` mentions in historical commit messages (known limit: they may autolink to new numbers in the new repository).

## Checks

- `node tooling/quality/check-docs.mjs` and `git diff --check`.

## Methodology considered

- isswf-writing: declined, mechanical link-text change.
