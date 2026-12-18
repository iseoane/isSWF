# I0092: Repository without the company GitHub account

Type: maintenance

Integration: per-job-pr

## Objective and authority

Deliver a working isSWF repository in which the company GitHub account and its email domain appear nowhere: not as author, committer or tagger, and not in messages, files, collaborators or contributors. Do not delete the company account. It may still open issues, but it may not commit, open pull requests or merge. Operator 2026-12-08: the initiative is approved, and its irreversible steps (history rewrite, repository rename and recreation, collaborator removal, release recreation, local reset and gc, deletion of the legacy repository after J5 confirmation) are pre-authorized. Run to delivery and wait for the operator only for J5. Records never name the company account or domain: they say "the company account".

## Decisions

- Operator 2026-12-08: there is one job per step, using the per-job PR flow. Extra review rounds are granted.
- Coordinator 2026-12-08 (inventory before J1): the publication channels are GitHub Pages (workflow build) and the Claude plugin marketplace (`.claude-plugin/marketplace.json`, served from the repository). There is no npm package (registry 404). The repository has no forks, no secrets, no variables, no rulesets and no branch protection. Pages uses the `github-pages` environment.
- Coordinator 2026-12-08: the history rewrite maps the company identity to the operator's personal identity already used in history. Every commit SHA changes, so records that pin old SHAs need the commit map kept in the backup to translate them (known limit).
- Coordinator 2026-12-08 (J003 V001 F5): main is not frozen at J003, because record commits move it. J004 freezes the live old `main` after removing the company collaborator, re-runs the J003 procedure from the backup copy with that SHA, which refuses on a mismatch, and re-runs check-quality on the repinned commit. The `.factory/` and `.audit/` SHAs stay under the known limit above.
- Operator 2026-12-08 (J004 V002 F2): add an always-running `Platform checks` job now and require it in the `main` ruleset, instead of accepting a ruleset without the platform checks.

## J001

- Status: completed
- Size: S
- Objective: A full backup and inventory exist outside the repository, and links to this repository's pull requests and issues are plain text.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `~/Work/isSWF-backup-20261208` holds a mirror clone and an API dump covering issues, PRs, comments, releases with assets, tags, settings, rulesets, secret and variable names, webhooks, Pages, labels and environments. It also holds the identity inventory.
- A PR turns links to this repository's PRs and issues into plain text ("PR #N (previous repository)").

### Evidence

- V002 pass at 7a446293; job verify pass at 4650fcec; PR #520 CI green

## J002

- Status: completed
- Size: M
- Objective: An identity guard keeps disallowed identities out of commits, pull requests and files.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `.github/allowed-identities.json` lists only allowed emails and logins.
- A check-identities script is in place, with pre-commit and pre-push hooks installed by `prepare`. CI has an `identities` job over base..`pull_request.head.sha`.
- A `pull_request_target` workflow checks out only the base and closes, then comments on (`|| true`), PRs from logins that are not allowed.
- No file names the company account or domain. The tests fail first (RED) and then pass.

### Evidence

- V004 pass at 74468bd1 (V001-V003 fail, corrected); job verify ok at 74468bd1; PR #521 CI green incl. Identity guard

## J003

- Status: completed
- Size: M
- Objective: A rewritten history in a fresh clone has no company identity, while keeping every tree and the commit count.
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `git filter-repo --mailmap` is run with the mailmap in the scratchpad, and it covers tags and trailers.
- Each ref's tree equals the original's, and the commit counts match. A search for the account and the domain returns 0.
- The repository's checks pass on the rewritten clone.

### Evidence

- V002 pass at bc4866e4 (V001 fail, F1-F5 fixed); rewrite from main bc4866e4: 83 refs tree-identical, 3056/3056 commits, 0 hits in metadata and 10745 blobs; check-quality pass on the repinned rewrite (A001)

## J004

- Status: completed
- Size: M
- Objective: The rewritten repository is published under the original name, with its releases, Pages, Actions and ruleset, and the old one is kept private as `isSWF-legacy`.
- Depends on: J003
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Collaborators:
  - The company account is no longer a collaborator.
  - The legacy repository is private.
  - The new public repository has `main`, all tags and the releases recreated with their notes and original assets.
- Settings:
  - Pages is enabled.
  - Actions is enabled.
  - The `main` ruleset requires a PR and the `identities` check plus the existing checks, blocks deletion and force push, and allows bypass for the admin only.
  - The merge settings follow the setup.
- Verification:
  - The first CI run is green.
  - The contributors API shows only the personal account.
  - A commit search for the company account returns 0.
- Local cleanup: the local checkout is reset to the new origin, the reflog is expired, gc has run, and the rewrite clone is deleted.

### Evidence

- None.

### Evidence

- V003 pass at 51990a1c (V001, V002 fail, corrected; F2 operator decision); PR #4 merged as ab642617 after green CI run 48052572237 incl. Platform checks; Pages run 48054030578 ok, site 200

## J005

- Status: completed
- Size: S
- Objective: The operator confirms the external channels and other machines, then the legacy repository is deleted and the initiative closes.
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The operator confirms these items:
  - the publication channels: Pages and the Claude marketplace sources;
  - git and gh on the other machines;
  - re-cloning, and re-adding marketplace and Pi sources.
- After that confirmation, `isSWF-legacy` is deleted and the close verification passes.

### Evidence

- Operator 2026-12-08 confirmed Pages (README with images) and the marketplace (re-added from the new repository, main ccae43d5, version 1.12.0), and accepted issues #1-#3 and the ruleset admin bypass; operator deleted isSWF-legacy (API: not found); old local fixture clones and merged branches removed, the backup kept by operator decision; other machines are reconfigured by the operator outside this initiative; close verification passed at ccae43d5

## Proposals

- Guard the "Changed paths" label of attempt records mechanically (J002 V004 F11). Resolved: record-check `changed-paths-label` (tools/isswf-record-check-core.mjs); confirmed 2026-12-18 in I0108.
- Derive or check attempt-record report timestamps instead of writing them by hand (J003 V002). Resolved: d963e80b (I0093) checks record timestamps; confirmed 2026-12-18 in I0108.
