# Job brief

## Identity and authorization

- Job ID and brief revision: I0122 J003, r1
- Source issue or request: `.factory/initiatives/I0122/plan.md`, J003; the operator: "si la recomendacion es hacer un codegraph index, ¿no lo podemos automatizar en lugar de pedirselo al usaurio?".
- Trusted authorization reference: the plan Decisions of 2026-12-21, which quote the operator's start of I0122 with everything approved and the "si" to this job.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0122-j003-a001` in its worktree only: no package installs, network, live model dispatches or push. It never runs the real `codegraph index`; the tests use a stand-in command.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations, the review and the one live run.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd and isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0122-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (query it with `projectPath` `/home/iseoane/Work/isSWF`).

## Objective

- Observable outcome: at activation the coordinator runs one command that rebuilds an outdated Codegraph index of the primary checkout, and reports it in one line, instead of asking the operator to run `codegraph index`.
- Why this work is needed: after a Codegraph update the index keeps the old extraction until someone rebuilds it. The rules forbid the coordinator to do it, so it asks the operator each time.
- Size: S, one small tool with its tests, and the rules and guides that forbid it today.

## Scope and acceptance

- Impact map: read at the target base.
  - `codegraph status --json <path>` (1.6.7) gives `initialized`, `rebuildInProgress`, and `index` with `reindexRecommended`, `state`, `builtWithVersion`. `codegraph index -q <path>` rebuilds the full index; on this repository (284 files) it took 8.4 s.
  - Starting the command: `resolveHost` in `tools/isswf-host-command.mjs`, used for Codegraph by `findConsumers` in `tools/isswf-handoff.mjs` with `cwd: tmpdir()`, so a relative PATH entry cannot name a file of the checkout. On Windows it finds the `.exe` or a launcher script, never a `.cmd` alone.
  - Primary checkout: `locateCheckout` in `tools/isswf-memory-check-core.mjs` (not exported) finds it for a linked worktree. `tools/isswf-memory-check.mjs` is documented as starting no process: do not put the refresh there.
  - Activation: `.agents/skills/isswf-coordinator/SKILL.md`, section 1 ("On activation and on resume"), which points to "Engram and Codegraph usage" in `.agents/skills/isswf-coordinator/references/records.md`.
  - Rules that forbid it: `AGENTS.md:95` ("never set them up, rebuild or reindex them as a side effect"), the same sentence in the template of `.agents/skills/isswf-setup/SKILL.md:59`, `:73` ("never installs, upgrades or reindexes them") and `:94` ("never re-run init or reindex as a side effect"), and `records.md:68` ("they do not authorize rebuilding an existing index").
  - Tests that pin these texts: `tests/host-portability.mjs:435-460` and `tests/coordinator-split.mjs` (each pre-split sentence stays, or is listed in `REWORDED`).
  - Lists that name each tool: `tooling/quality/knip.json`, `tools/check-quality.mjs` (test list), `tooling/quality/test-budgets.json`, `verification.json` when it maps tools to tests, and the ownership table of `docs/en/architecture.md` and its Spanish mirror. Check `tools/factory-package.mjs` for whether a CLI tool needs an entry.
  - Guides: `docs/en/installation.md:145-147`, `docs/en/operations.md` near the Codegraph guard and the memory-use note, and their Spanish mirrors.
- Quality inventory:
  - Lint: oxlint in the job tier.
  - Tests: none for this behavior; add one test file.
  - Build: a new tool must reach the package like its siblings.
  - Dead code: Knip in the job tier; export only what another module or test imports.
  - Duplicated logic: reuse `resolveHost` and the primary-checkout lookup; do not write a second one.
- Included paths or behavior:
  1. `tools/isswf-codegraph-refresh.mjs --project <checkout>`: finds the primary checkout, reads `codegraph status --json` there and runs `codegraph index -q` there once only when `initialized` is true, `rebuildInProgress` is false and `index.reindexRecommended` is true. After a rebuild it reads the status again, so the report says whether the index is current.
  2. It prints one JSON object with a named `outcome` and one `message` line the coordinator can repeat. Outcomes: refreshed; current; absent (no `.codegraph/`); being rebuilt; not installed or not startable; failed or timed out (which command, exit code, a short stderr tail); still outdated after the rebuild. Choose short stable names.
  3. It never runs `codegraph init`, never runs `index` without a readable status, and does not retry. With no `.codegraph/` directory it starts no process.
  4. Each command has a timeout. A failure, a timeout, an unreadable status or a missing field is an outcome, not a crash; exit 0 for every outcome, and exit 2 only for wrong usage, so a refresh never blocks the work. A killed rebuild can leave a partial index: give the rebuild a generous limit (10 minutes), and say in the timeout message that the operator should run `codegraph index`.
  5. The coordinator skill runs it once per session at activation, in the background when the host supports it, and repeats `message` in its first report only when the outcome is not current, absent or not installed. It does not run it again on resume after a compaction.
  6. The rules allow exactly this case: the coordinator's refresh of an existing, outdated index with this command. Setup, workers, reviewers and every other case stay forbidden, and creating an index still needs the operator's yes. In setup, say what a target project with the previous template sentence does: its section stays valid and unchanged, and is not reported as inconsistent.
  7. The guides describe it in both languages. Add each replaced statement to `tooling/quality/stale-statements.json`.
- Explicit exclusions: a session hook; `codegraph sync`, `init`, install or upgrade; the memory-use note and the Codegraph guard; Engram; other projects.
- Acceptance criteria:
  1. A test for each outcome of point 2 with a stand-in command, which also shows that `index` ran once or not at all, and that `init` never ran.
  2. From a linked worktree the command works on the primary checkout.
  3. The tests run on Linux and Windows with the same start path the tool uses, without a shell.
  4. The rules, the coordinator skill, setup and the guides agree with each other and with the tool, in both languages.
  5. The tool reaches the package and the quality lists like its siblings.
- Checks and expected evidence:
  - `node tests/isswf-codegraph-refresh.mjs .`
  - `node tests/isswf-memory-check.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/coordinator-split.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The worker also runs `oxfmt --check` on its changed code files and the job tier on its final commit, outside this list, and records each exit code and wall-clock time.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit that fails on an assertion (not on a missing module), then the GREEN commit, in the attempt template form. isswf-writing: name the reader of each changed text and show which behavior supports it.
- Methodology considered:
  - isswf-writing: selected: rules for agents and guides for people change in several places.
  - isswf-interview: not selected: the outcome and its limits are in the plan (Decisions 2026-12-21).
  - researcher: not selected: the command's behavior was read from the installed version.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: selected: one new tool boundary beside two existing ones.
  - execution principles: selected: the command changes shared state that a daemon or another session can use at the same time.
  - verification principles: not selected: no defect; focused tests cover each outcome.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: each outcome is a cheap behavioral test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: it starts an executable the user installed, through the existing lookup that keeps checkout files out.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: one printed result.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The tests cover the outcomes; the review judges the limits of the new permission and the texts.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f6a8e68d17cd1c3e8f3479ad8f267149c0978aae
- Referenced input paths: `.factory/initiatives/I0122/plan.md` and the paths of the impact map.
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed locally; CI runs the new test there. The Windows layout of an installed Codegraph is unknown; without an `.exe` or launcher the outcome is not startable.

## Dependencies and ownership

- Dependencies: J002, integrated into `initiative/I0122`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0122-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0122/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0122-j003-a001`, integrated into `initiative/I0122`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
