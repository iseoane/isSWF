# Job brief J003 / r3

Supersedes [r2](brief-r2.md) with the J002 contract (PR #438, `tools/isswf-projects.mjs`). Scope stays the operator decision of 2026-11-28: read-only report, no deletion.

## Identity and authorization

- Source: operator chat 2026-11-28 ("Ok" to continue with J003).
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). That covers implementation, focused checks, review and corrections, commits, the feature-branch push, the PR and exact-head CI. Merge follows the standing grant unless the risk is HIGH.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: the checkpoint commit named in the dispatch prompt.

## Objective

The operator runs one read-only command and sees which isSWF versions each host has installed, which are active, which the host has orphaned and when it is expected to sweep them, and which inventoried projects recorded a different version. The command never changes anything.

## Design (decided by the coordinator)

- Add a `versions` command to `tools/isswf-projects.mjs`, with JSON output like `list`. Optional flags `--claude-home <abs>` and `--pi-home <abs>` replace the defaults `~/.claude` and `~/.pi`; tests use them.
- **Claude** (`claude` key):
  - Read `<claude-home>/plugins/installed_plugins.json` (`version: 2`, `plugins["<name>@<marketplace>"]` arrays with `scope`, `installPath`, `version`, `gitCommitSha`). Take the entries whose plugin name is `isswf`.
  - For each, list the sibling version directories of `dirname(installPath)` (the `<cache>/<marketplace>/isswf/` directory).
  - For each version directory report `version`, `active` (true when it equals an entry's `installPath`, compared as a Windows-insensitive key with `projectKey`) and `scope`. When a `.orphaned_at` file exists, also report `orphanedAt` (ISO time from its epoch-milliseconds content) and `expectedSweepAt` (orphanedAt + 14 days, labelled `basis: "documented host behavior, not guaranteed"`).
  - A missing file or directory gives `{ status: "absent" }`. An unparsable file gives `{ status: "unreadable" }`. Never create anything.
- **Pi** (`pi` key):
  - Read `<pi-home>/agent/settings.json` `packages` entries naming `isswf`. For a `git:` source, resolve the managed checkout under `<pi-home>/agent/git/<host>/<path>`.
  - Report the `package.json` version, and the commit from `.git/HEAD` (a direct SHA, or a ref resolved through `.git/refs/...` or `packed-refs`).
  - Report `previousCopies: 0` with `note: "Pi updates the checkout in place and keeps no previous copy"`.
  - Missing gives `absent`. Do not run `git` or `pi`.
- **Projects** (`projects` key): for each inventory entry and host, compare the recorded version with the installed active version of that host. Report `matches`, `differs` or `unknown` when either side is `unknown` or absent. Keep `complete: false` from the inventory.
- **Known limits to document**:
  - The `state-ambiguous` edge from J002 V002 N1: a directory plus a non-directory state path gives the raw error.
  - The sweep date is an expectation, not an observation.
  - Linux paths are the same defaults under `$HOME`, which is unverified live.

## Acceptance

From the J003 plan entry:
- Each Claude version is listed with active or orphaned state and its dates.
- Pi's version and commit are listed, with the no-previous-copy note.
- Differing and unknown project usage is listed.
- The command never deletes, moves or edits anything.
- Missing locations are reported, not created.
- Focused tests cover active, orphaned, missing-location and unknown-usage cases with injected Windows and Linux paths.
- A test asserts that the fixture tree is byte-identical after `versions`.

## Reading map (base `main`)

- `tools/isswf-projects.mjs`: `inventoryPath`, `projectKey`, `readInventory`, the `list` command and the CLI dispatch. Follow its style and refusal codes.
- `tests/isswf-projects.mjs`: fixture and `ISSWF_INVENTORY` pattern.
- `docs/en/operations.md:204` "Project inventory" and its `docs/es` mirror: add the `versions` command and its limits.
- `.agents/skills/isswf-setup/SKILL.md:127-151`: the "Previous-version retention and cleanup are unsupported/deferred" paragraph. Point it to `versions` as the read-only report, and keep the no-deletion rule.
- The I0069 J001 record [A001](../J001/A001.md) has the observed Windows layout. `.orphaned_at` holds epoch milliseconds, for example `1794824428689`.

## Quality inventory

ESLint, Knip, `tests/*.mjs` and the docs check run through `node tools/check-quality.mjs`. CI runs the full check. There is no build step.

## Checks

- `node tests/isswf-projects.mjs .`
- ESLint on the changed files, using `node tooling/quality/node_modules/eslint/bin/eslint.js --config tooling/quality/eslint.config.mjs <files>`
- `node tooling/quality/check-docs.mjs`
- `git diff --check`
- Update `.factory/verification.json` if its guard asks for it.
- The full check is left to CI: there are no packaging changes, and `tools/*.mjs` is globbed. If the worker touches lint or packaging config, run `node tools/check-quality.mjs` once.
- Record each check's SHA and wall-clock time.

## Methodology considered

- design-principles: selected, because this adds an output contract.
- isswf-writing: selected for the guide and the skill. Read `references/human-documents.md` and `agent-documents.md`.
- isswf-security: not selected. The command only reads local metadata, and output paths are the operator's own.
- isswf-tdd and isswf-e2e: not selected. Focused fixture tests are enough.
- Review: semantic, independent, after the worker.

## Exclusions

- No deletion or update, and no running `claude`, `pi`, `git` or version managers.
- No reading of credentials. Only the named files are read.
- No change to the real `~/.claude` or `~/.pi` trees in tests.
