# Job brief J002 / r1

## Identity and authorization

- Source and authorization: operator 2026-12-08 request (the initiative is approved, per-job PRs, extra review rounds granted). Records and code never name the company account or domain.
- Target base: `main`. Risk MEDIUM, because a `pull_request_target` workflow is a trust boundary.

## Objective

See J002 in [plan.md](../../plan.md).

## Scope

In:

- **Allowlist.** `.github/allowed-identities.json` lists the allowed identities and nothing else.
  - Emails: `inaki.seoane@gmail.com`, `93334778+iseoane@users.noreply.github.com` and `noreply@github.com`. `noreply@github.com` is allowed only as a committer, for GitHub web merges.
  - Logins: `iseoane`.
- **Script.** `tools/check-identities.mjs` is plain Node with no dependencies, so it runs on Linux and Windows.
  - Given a commit range, it fails on any author or committer email not in the allowlist. It also checks `Co-Authored-By` and `Signed-off-by` trailers.
  - Tagger emails of annotated tags in the range use the same rule.
  - `--login <login>` checks a login.
- **Hooks.** A pre-commit hook and a pre-push hook in Node.
  - pre-commit checks the configured `user.email` and the `GIT_COMMITTER_EMAIL`/`GIT_AUTHOR_EMAIL` overrides.
  - pre-push checks the pushed range.
  - They are installed by the `prepare` script in `package.json` through `core.hooksPath`, or by copying into `.git/hooks`. Choose the option that keeps existing hooks working; `core.hooksPath` is unset today.
  - `prepare` must be a no-op outside a Git work tree (for example under `npm pack` or an installed package).
  - The hook files stay out of the package allowlist.
- **CI.** An `identities` job in `.github/workflows/quality.yml` runs the script over `base..${{ github.event.pull_request.head.sha }}` on PRs and over the pushed range on push.
- **Closing workflow.** A new `.github/workflows/identities-pr.yml` runs on `pull_request_target`.
  - It checks out the base only and never runs PR code.
  - It reads the PR opener's login. When the login is not allowed, it first closes the PR with `gh pr close`, then comments with `|| true`.
  - It sets minimal `permissions`.
- **Tests.** `tests/check-identities.mjs` uses temporary repositories and `example.com` addresses.
  - Cases: an allowed author, a disallowed author, a disallowed committer, a disallowed trailer, `noreply@github.com` as author (refused) and as committer (allowed), a disallowed login, and `prepare` outside a work tree.
  - Add the test to the right `verification.json` row.
- **Docs.** The en/es `development.md` describes the guard.

Out: rewriting history (J003) and repository settings (J004).

## Checks

Write the failing test first: run it with the RED result recorded before the implementation exists. Then run:

```sh
node tests/check-identities.mjs .
node tests/release-package.mjs .
node tests/platform-package.mjs .
node tooling/quality/check-docs.mjs
git diff --check
```

`tests/platform-package.mjs` runs if available locally.

No file may contain the company account or domain. Fixtures use `example.com`.

## Methodology considered

- isswf-tdd: selected, because the operator asked for a real RED.
- isswf-security: selected for the `pull_request_target` workflow, which checks out the base only, never runs PR code and uses minimal token permissions.
- isswf-writing: selected for the development-guide section.
