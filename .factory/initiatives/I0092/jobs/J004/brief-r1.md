# Job brief J004 / r1

## Identity and authorization

- Source and authorization: operator 2026-12-08 request (initiative approved, irreversible steps pre-authorized, per-job PRs, extra review rounds granted). Records never name the company account or domain.
- Risk HIGH. The steps are pre-authorized by the operator.

## Objective

See J004 in [plan.md](../../plan.md).

## Scope

In:

1. Remove the company account as a collaborator.
2. Refuse to continue if old `main` moved since the J003 freeze.
3. Rename `iseoane/isSWF` to `isSWF-legacy` and make it private.
4. Create a public `iseoane/isSWF` with the description and homepage copied, and Actions disabled.
5. Push `main` and every tag.
6. Recreate the 44 releases with their original notes and original asset bytes. Old PR and SHA references in the notes become plain text, with a known-limit line pointing to the commit map.
7. Recreate the labels.
8. Enable Actions and Pages (`build_type=workflow`).
9. Add a `main` ruleset:
   - a PR is required;
   - the required checks are `identities` and the existing Quality checks;
   - deletion and non-fast-forward are blocked;
   - only the admin can bypass.
10. Set the merge settings from `.factory/project-setup.md`.
11. Verify the result:
    - the first CI is green;
    - the contributors API, retried until it returns 200, lists only `iseoane`;
    - a commit search for the company account returns 0, retried until indexed.
12. Clean up locally:
    - reset the local checkout to the new origin;
    - expire the reflog and run gc;
    - delete the rewrite clone.

Out: deleting the legacy repository (J005).
