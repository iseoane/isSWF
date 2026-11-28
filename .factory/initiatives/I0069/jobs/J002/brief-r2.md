# Job brief J002 / r2

Replaces the r1 placeholder with J001 findings ([A001](../J001/A001.md)).

## Identity and authorization

- Source: operator chat 2026-11-28 ("Ok" to "refine J003 as a read-only report and start J002").
- Authorization: feature-to-PR start under `.agents/roles/references/feature-delivery.md`: implementation, focused checks, required review and corrections, commits, feature-branch push, PR and exact-head CI. Merge follows the standing grant unless the risk is HIGH.
- Profile: worker (`.agents/roles/worker.md`), separate worktree under `isswf.worktreeRoot`, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: the checkpoint commit named in the dispatch prompt (current `main`).

## Objective

The operator can list the repositories on this machine that have an isSWF setup, with their state directory, recorded version and whether the path still exists. Setup adds or updates the current project's entry. J003 later reads this inventory.

## Design (decided by the coordinator)

- New tool `tools/isswf-projects.mjs` with two commands, JSON output like the other tools:
  - `record --project <abs Git root> --host <claude|pi> --version <x.y.z|unknown>`: adds or updates the entry for that root (keyed by its real path; on Windows compare case-insensitively). Refuses a path that is not a Git root or has neither `.isswf/` nor `.factory/` (use `tools/project-state.mjs` `stateDirectory`), and writes nothing then.
  - `list`: read-only. Each entry: path, state directory, hosts with recorded version and `recordedAt`, and `exists` (path present and still has a state directory); missing ones are reported `stale`, never removed. The result always carries `complete: false` with the reason that projects set up before the inventory existed are not listed.
- Per-user location, outside any repository: Windows `%LOCALAPPDATA%\isswf\projects.json`; Linux `$XDG_STATE_HOME/isswf/projects.json`, else `~/.local/state/isswf/projects.json`. An `ISSWF_INVENTORY` environment variable (absolute file path) overrides it; tests must use it so no test touches the real inventory.
- File: `{ "schemaVersion": 1, "projects": [ { "path", "stateDir", "hosts": { "<host>": { "version", "recordedAt" } } } ] }`. No secrets, no other fields. Write atomically (temp file + rename); an unreadable or unknown-schema file is refused, not overwritten.
- `isswf-setup` SKILL.md: in "Record and report" (and after an observed package update in "Explicit host-native package update"), the setup runs `record` for the current project with the host and the loaded release version (the skill's own version line), or `unknown`. Development of isSWF itself does not run it.

## Acceptance

From the J002 plan entry, unchanged: setup adds or updates the entry, none for a non-isSWF repository; `list` is read-only, shows stale paths without deleting, marks the inventory incomplete; per-user location with no secrets, Windows and Linux, Pi and Claude Code; focused tests for add, update, stale path and empty inventory. Also: a refused `record` leaves the file unchanged.

## Reading map (base `main`)

- `tools/project-state.mjs:7-17` `stateDirectory`: state selection to reuse.
- `tools/isswf-record-new.mjs`, `tests/isswf-record-new.mjs`: CLI/JSON style and test style to follow.
- `tools/isswf.mjs:47-52` atomic write pattern.
- `.agents/skills/isswf-setup/SKILL.md:127-151`: where setup records.
- Packaging and lint registration: every place that lists `tools/isswf-plan-edit.mjs` (`tools/check-quality.mjs`, `tooling/quality/knip.json`, package allowlists in `tools/factory-package.mjs` and manifests); add the new tool and test the same way.
- Docs: `docs/en/operations.md` (add a "Project inventory" section next to "Record creation") and its `docs/es/operations.md` mirror; `GLOSSARY.md`/`GLOSSARY.es.md` if a new term ("project inventory") is introduced.

## Quality inventory

ESLint, Knip, `tests/*.mjs`, docs check via `node tools/check-quality.mjs`; CI runs the full check. No build, no clone detector.

## Checks

- `node tests/isswf-projects.mjs .` (new): add, update (second host and version change), refusal for a non-isSWF repository leaves the file unchanged, stale path listed not removed, empty/missing inventory, `ISSWF_INVENTORY` override, Windows case-insensitive key (unit-level on the path compare).
- `node tooling/quality/check-docs.mjs`, `git diff --check`.
- Full `node tools/check-quality.mjs` once at the final head, because packaging changes (AGENTS.md rule). Record wall-clock time of each check.
- Linux: covered by CI on the PR; the location resolution must have a test that injects `platform`/env rather than relying on the host OS.

## Methodology considered

- design-principles: selected (new data shape and tool contract).
- isswf-writing: selected (operations guide and setup skill, both languages).
- isswf-tdd: not selected; focused tests written alongside are sufficient.
- isswf-security: not selected; file holds only local paths and versions, no secrets.
- isswf-e2e: not selected; a CLI tool covered by focused tests.
- Review: semantic review by an independent reviewer after the worker, because it adds a tool contract, a setup-skill instruction and packaging.

## Exclusions

No change to the real per-user inventory, host settings or installed packages. No cleanup or deletion (J003). No migration of existing projects.

## Return

Attempt record in the job directory with the template fields, commits on the job branch, checks with their SHAs and times.
