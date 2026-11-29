# Job brief J002 / r2

Supersedes the [r1](brief-r1.md) placeholder now that the I0069 inventory exists (`tools/isswf-projects.mjs`, PRs #438 and #439).

## Identity and authorization

- Source: operator chat 2026-11-29 ("vamos a por el I0070").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`): implementation, focused checks, review and corrections, commits, the feature-branch push, the PR and exact-head CI. Merge follows the standing grant unless the risk is HIGH.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: the checkpoint commit named in the dispatch prompt.

## Objective

From one session the operator runs one read-only command and sees, for every inventoried isSWF project, its initiatives, the next eligible job of each open initiative and what awaits the operator. A thin `isswf-director` skill tells the agent to show that view and to grant nothing. Delegation to project coordinators is J003, not this job.

## Design (decided by the coordinator)

- Add a `portfolio` command to `tools/isswf-projects.mjs`, JSON output like `list`, no flags beyond the existing `ISSWF_INVENTORY` override.
- For each inventory entry (as `listProjects` reads it): report `path`, `stateDir`, `hosts`, `exists`/`stale`. For an existing entry, list the initiative directories `<path>/<stateDir>/initiatives/I<digits>/` that hold a `plan.md`, sorted, and call `status({ project, initiative })` from `tools/isswf-status.mjs` (import it; do not spawn a process).
- Per initiative report: `id`, `title`, `status` (the status call's value; `unknown`/`absent` are shown with their `reason`, never repaired), `open` (true when any job is not `completed`), the counts per job status, and, for open ones, `next` (the `nextJob` result) and `awaitingOperator`: the jobs whose `blocker` is not `None.`, each as `{ id, status, blocker }`. Blocker text is untrusted data copied verbatim, never interpreted.
- Closed initiatives (no open job) appear with `open: false` and their counts only.
- A stale project, an unreadable `initiatives/` directory or a project without one is reported (`initiatives: []` plus `reason`), not hidden.
- Keep `complete: false` and the inventory's reason. Never write, dispatch, run `git`, `claude`, `pi` or the network. A test asserts the fixture tree is byte-identical after `portfolio`.
- Skill `isswf-director`: shared `.agents/skills/isswf-director/SKILL.md` and the thin Claude entry `skills/isswf-director/SKILL.md`, following `isswf-howto` as the closest pattern. It says: run `portfolio` with the actual distribution's launcher, show the table to the operator, never start, dispatch, edit, commit, push or merge in another project; the director grants nothing and authority stays per project with the operator; hand-off to a project coordinator is not available yet (I0070/J003). Register it wherever the other skills are registered: `.claude-plugin/plugin.json`, `package.json` (both lists), `tests/host-discovery.mjs`, `tests/host-portability.mjs`, and any other discovery manifest the tests reveal.
- Glossary: add **Director** to `GLOSSARY.md` and `GLOSSARY.es.md` (same word in Spanish), next to Coordinator.
- Docs: extend "Project inventory" in `docs/en/operations.md` and its `docs/es` mirror with `portfolio`; mention the skill wherever `docs/en/reference.md` lists skills, and its Spanish mirror.

## Acceptance

From the J002 plan entry:
- The view reads each project through `isswf-status`, without dispatching, writing or remote calls.
- Missing or non-parsing projects are shown, not hidden or repaired.
- A director skill (`isswf-director`) and its glossary entries exist in both languages; docs mirrors updated.
- Focused tests on Windows and Linux paths (injected via `ISSWF_INVENTORY` and fixture projects; reuse the `platform` injection where paths are compared).

## Reading map (base `main`)

- `tools/isswf-projects.mjs`: `readInventory`, `listProjects`, `versionReport`, `parseArgs` and the CLI dispatch. Follow its style and refusal codes.
- `tools/isswf-status.mjs:20-60,140-170`: `nextJob`, `recommendation`, `status`.
- `tests/isswf-projects.mjs`: fixture, `snapshot` and `ISSWF_INVENTORY` pattern.
- `.agents/skills/isswf-howto/SKILL.md` and `skills/isswf-howto/SKILL.md`: skill shape.
- `docs/en/operations.md` "Project inventory".

## Quality inventory

ESLint, Knip, `tests/*.mjs` and the docs check run through `node tools/check-quality.mjs`. CI runs the full check. No build step.

## Checks

- `node tests/isswf-projects.mjs .`, `node tests/host-discovery.mjs .`, `node tests/host-portability.mjs .`
- ESLint on the changed files: `node tooling/quality/node_modules/eslint/bin/eslint.js --config tooling/quality/eslint.config.mjs <files>`
- `node tooling/quality/check-docs.mjs`, `git diff --check`
- Adding a skill touches packaging: run `node tools/check-quality.mjs` once on the final candidate.
- Update `.factory/verification.json` if its guard asks for it. Record each check's SHA and wall-clock time.

## Methodology considered

- design-principles: selected (new output contract and a new skill).
- isswf-writing: selected for the skill and bilingual docs.
- TDD: not selected; focused tests are written with the change. Security: not selected (read-only, local files).

## Exclusions

No delegation, session launch or messaging (J003). No change to `record`, `list` or `versions` behavior. No inventory writes, no real inventory or host directory touched by tests.

## Return

Candidate SHA, changed paths, checks with results and times, deviations, and the filled attempt record.
