# Work on isSWF

[Home](../../README.md) · [Español de España](../es/development.md)

This page is for changing the factory itself. To use it in another project, start with [installation](installation.md).

## Find the relevant source

| Location | Contents |
| --- | --- |
| `.agents/skills/` | The shared setup, coordinator, and source-only triage instructions. |
| `.agents/roles/` | Agent responsibilities and supporting references. |
| `tools/` | The factory's executable tools. |
| `skills/`, `.claude-plugin/` | Claude Code integration files. |
| `tests/`, `tooling/` | Development checks and maintenance tools. |
| `docs/en/`, `docs/es/` | Matching current user and development guides. |
| `docs/` root | Stable English technical resources. |

The development repository may still keep its own records under the legacy `.factory/`. That is not a reason to migrate them as part of an unrelated code or documentation change.

Read [AGENTS.md](../../AGENTS.md) before making changes. Keep the work bounded and preserve existing operator edits.

## Build a local release

If you have repository access, obtain the source:

```bash
git clone https://github.com/iseoane/isSWF.git
cd isSWF
```

The repository's `.gitattributes` keeps text checkouts in LF on Windows and Linux, even with `core.autocrlf=true`; detected binary files remain unchanged. This preserves exact runtime-to-Git byte checks and resource frontmatter. Do not normalize bytes inside integrity verification or disable its checks. Adding attributes does not rewrite an existing working copy: if an older checkout still has CRLF runtime files, preserve local work and use a fresh clone of a revision containing this policy. Do not force-reset a dirty checkout or change global Git settings to hide the mismatch.

Keep source development on Node.js and `.mjs`. Install a trusted Bun compiler for release construction only. Bun 1.4.3 is the locally tested compiler. The builder defaults to Bun, while `--runtime node` retains the original development-fixture layout. Choose a commit that contains the complete release tools. The builder reads that commit, not uncommitted edits. If the installation work has not yet been committed in your checkout, do not expect the earlier commit to contain it.

Use the full commit SHA in place of `FULL_COMMIT_SHA` and an absent output folder outside the source repository:

```bash
node tools/build-release.mjs --source "$PWD" --revision FULL_COMMIT_SHA --output /path/to/isswf-release --runtime bun
```

That folder is what the [installation commands](installation.md) use. Building it does not publish to npm, register a marketplace, or change another project's version. The SHA identifies the chosen source; installing the prepared folder does not create a new source revision.

The compiler enables `--compile-autoload-package-json` so generated tasks can resolve the existing host SDK's package entry and transitive dependency exports. This does not bundle or install that SDK. The executable also resolves relative `.mjs` task paths from the working directory.

Use `--target` to select a separate Linux, macOS, or Windows artifact. The native platform matrix verifies one bounded installed mutation journey on Linux and Windows: initialize a project, invoke the pinned plan tool to prepare/repeat a plan, and refuse an uncertain write claim without changing protected bytes. This does not establish complete Windows migration/recovery or worker-executor/isolation support.

The [technical installation guide](../installation.md) covers tarballs and the exact package checks.

## Quality checks

Use Node.js 24 or later with npm and Git. Run the portable checks from the repository root:

```bash
node tools/check-quality.mjs
```
The portable check includes `node tooling/quality/check-docs.mjs`: it checks current guide mirrors, local links, section coverage and identical shell examples. It also rejects obsolete audit procedures copied into current technical guides. It does not prove translation quality or execute the examples.

The check runs its test scripts concurrently, `max(1, min(4, availableParallelism() - 1))` at a time by default. Set `ISSWF_CHECK_CONCURRENCY` to a positive integer to change that (any other value is an error); `1` runs them one at a time in table order. A failing script does not stop the other test-pool scripts: the run lists every failed script with its output and exits nonzero. A failure of the unrun-tests check or the syntax pass still stops the run before the pool.

A test leaves nothing behind in the temporary folder, also when it fails. The check gives each script a temporary folder of its own (`TMPDIR`, `TEMP` and `TMP`) and fails when something is left in it, naming the script and at most five entries; a failure of the script itself is reported first. A script that hits its timeout cannot clean up, so it can be reported too. The check removes these folders when the run ends. It does not see what a test writes to a fixed path, and the CI steps that start tests without this runner do not have this check.

Each script runs with a small preload (`tooling/quality/spawn-counter.mjs`, passed through `NODE_OPTIONS` so nested Node processes inherit it) that counts every process the script's tree starts. The final JSON gains a `scripts` object with, per script, `ms`, `spawns`, `budget` and `timeoutShare` (elapsed time over that script's own timeout), and a `warnings` list. `tooling/quality/test-budgets.json` maps each script under `tests/` to its maximum spawn count: a number, or `{ "win32": n, "linux": n }` when the count differs by platform (macOS uses the `linux` value). Other tasks, such as `tools/isswf-handoff.mjs coverage`, whose count depends on Git history, report `spawns` with a `null` budget and are not budgeted. A budgeted script fails when it exceeds its budget by more than 10 % or 5 spawns, whichever is larger, and when it has no entry; the message names the script, its count and its budget. Lower a budget by editing its line, and add the observed count for a new script. A script above 50 % of its timeout is listed in `warnings`; above 80 % the run fails even though the script passed. Set `ISSWF_CHECK_BUDGETS=off` to turn these failures into warnings while exploring locally (any other value is an error); The Quality workflow never sets it; the manual measurement workflow (`measure-check-quality.yml`) sets it to `off`. The `win32` budgets of `tests/bun-release.mjs` and `tests/bun-release-legacy.mjs` are their counts without Bun; with `ISSWF_TEST_BUN` set on Windows both spawn far more and exceed those budgets. Every script has the same limit, 900 s on Windows and 60 s elsewhere, in `tools/check-quality.mjs` and in `tools/check-test-budgets.mjs`, so a timeout share means the same in both; no script has its own limit. Counting covers Node's `child_process` starts, so a process started another way, or from a child that replaces `NODE_OPTIONS`, is not counted.

The job tier of the verification runner approves a `test-budgets` check whose `covers` include `tests/`, `tooling/quality/test-budgets.json`, `tooling/quality/test-budgets.mjs`, `tooling/quality/spawn-counter.mjs` and `tools/`, so a changed test, tool or budgets file runs `node tools/check-test-budgets.mjs` and a documentation-only change does not select it. That command measures the top-level test scripts changed since the merge base with `origin/<isswf.baseBranch>` (`origin/main` by default) that have a budget entry or that the quality run lists in its test table, including a changed table test without one, which fails as having no entry in the budgets file. A CI-only test outside the table without a budget entry, and a deleted or renamed-away path, are not measured. When the budgets file changed, it also measures the scripts whose entry, for either platform, is new or different from the one at the merge base; a removed entry measures nothing by itself. It measures every budgeted script that exists at HEAD when that base or its version of the budgets file cannot be read or parsed, or when the counting preload, the budget rule, the command itself or a file under `tests/support/` changed. It applies the same rule and tolerance as the run above. It does not start a script it did not select: that budget is judged by the count of its row, when the run has one (below), and by `node tools/check-quality.mjs`, which measures every budget; pass `--all` after the project path (`node tools/check-test-budgets.mjs . --all`) to measure every budgeted script. It runs the selected scripts through the same pool and `ISSWF_CHECK_CONCURRENCY` as the run above, and reports a script that does not pass instead of judging its budget.

The `test-budgets` row has `counts: tooling/quality/spawn-counter.mjs` and stands after every other job row, so in a tier run the rows before it are counted while they run ([process counts](verification.md#process-counts-for-one-check)). A selected script whose row ran `node tests/<name>.mjs .`, passed and left a log is judged by that count, with the time share taken against the row's `timeoutSeconds`, and is not run again; the output names those scripts in `fromRows`. Every other selected script runs as described above, among them one whose row failed or timed out. A budgeted script that was not selected and has such a passed row is judged by the row's process count alone: its time share is reported and not judged, and the output names it in `countOnly`. So a tier reports a test that a tool change made start more processes, although neither the test nor its budget changed. `--all`, `--only test-budgets` and a run of the command by hand have no counts and measure every selected script. The counter writes a `start` line when it loads, so a script that starts no process leaves a log that is not empty. The rows of `.factory/verification.json` are ordered from the longest to the shortest measured time, so keep a new long row near the top.

The `check-quality` row has the same `counts`, so the close of an initiative does not run a test twice. In such a run the counter also gives each row what the full check gives a script: a temporary folder of its own and no Git settings of the machine. The full check does not repeat a script whose row ran `node <script>` or `node <script> .`, passed, left a log and left nothing in that folder. Its process count is still judged and its time is not, because the row ran beside others. The report names those scripts in `fromRows`. Any other script runs again, so a row that left something behind fails there with the names of what it left. A run of `node tools/check-quality.mjs` by hand, and CI, run every script.

The review coverage check (`tools/isswf-handoff.mjs coverage`) fails `check-quality` only when `ISSWF_COVERAGE=enforce`. CI sets it on pushes to `main` and `ci/**` and on pull requests that are ready for review, and re-runs on `ready_for_review`; a draft pull request and a local run leave it unset (or empty), so the unreviewed commits are printed as a warning and the run passes. Any other value is an error. A crash of the coverage tool fails the run in both modes. The push-time guard and `isswf-integrate` always enforce coverage.

For local verification of a change, run the focused tests for the changed behavior (`node tests/<name>.mjs .`) and `node tooling/quality/check-docs.mjs`. Run the full `node tools/check-quality.mjs`, which includes `tests/release-package.mjs`, once per initiative at its closing head, and earlier only when the change touches packaging: `tools/build-release.mjs`, `tools/factory-package.mjs`, `tools/bun-release.mjs`, `tools/release-source.mjs`, `package.json`, plugin manifests, or new, renamed or removed shipped files. CI runs the full check on every pull request that changes anything beyond documentation and initiative records (see "Documentation-only pull requests"), so packaging breakage from any other change still blocks delivery. A local run that skips the full check must say so in its report.

A change to a documented contract adds its old statement to `tooling/quality/stale-statements.json` in the same change (`phrase`, optional `regex` and `scope` glob, `reason`, `since`). `node tests/stale-statements.mjs .` then searches every text the package can ship, as `packagedFileSet` in `tools/factory-package.mjs` selects them, and the project-only skills under `.claude/skills/` and `.pi/skills/`, for each listed phrase after normalizing CRLF, and `check-docs` applies the same list to the guides that it reads: `docs/*.md`, `docs/en/*.md`, `docs/es/*.md` and the bilingual pages of the root, such as `README.md`. It also searches the landing page `docs/workflow-index.html` and the diagram data in `docs/diagrams/`. A scope of `docs/**` reaches the guides in both languages; `docs/*.md` reaches only the files directly under `docs/`. `regex` is a boolean flag (the phrase is then a regular expression), `scope` is a path glob, and matching ignores case. It finds a statement only when it is written the way the entry says: a paraphrase of the old behavior is not found.

When a brief selects TDD, each behavioral RED commit is test-only and intentionally fails; the following GREEN commit contains the passing change. If `git bisect` lands on a RED commit, use `git bisect skip` because that commit is expected to fail. A syntax or setup failure is not a valid RED result.

Git commands that hooks, guards, the pane and their runners start set `GIT_OPTIONAL_LOCKS=0` (the Claude hook, whose process call takes no environment here, passes `--no-optional-locks`), so a read never takes `index.lock` while someone commits; `node tests/git-optional-locks.mjs .` fails on a Git spawn in those sources that sets neither. A test creates its fixture repository with `initRepository` or `cloneRepository` from `tests/support/git-fixture.mjs`, which turns `core.fsmonitor` off for the new repository, and `node tests/fixture-repositories.mjs .` fails on a test that runs `git init` or `git clone` directly. Both run in `tools/check-quality.mjs`, and the job tier of the verification runner selects `fixture-repositories` for any change under `tests/`. A global `core.fsmonitor=true` otherwise leaves one `git fsmonitor--daemon` per fixture running. On Windows, this command runs the job-tier verification and reports by process ID any daemon that was not running before it and still is afterwards; it only lists processes and never stops one, and on another platform it prints `not-applicable`:

```bash
node tooling/quality/fsmonitor-daemons.mjs --project /absolute/checkout
```

Both scans are heuristics with known limits. `tests/git-optional-locks.mjs` recognizes a Git call only as a literal `git` command passed to `execFile`, `execFileSync`, `spawn`, `spawnSync`, `run`, `runAsync` or `$.process.run`, and only in the listed hook, guard, pane, plan, intake, verify and record-check sources; a Git call through another runner or a computed executable is not seen. `tests/fixture-repositories.mjs` matches a quoted `init` or `clone` argument on the same line as a runner named like git, sh, run or command, so a repository created through another line shape is not seen.

`tooling/quality/fsmonitor-orphans.mjs` is a separate check. On Windows and Linux, it lists any `git fsmonitor--daemon` whose worktree no longer exists, by process ID, and exits 1 when it finds one. Coordinators stop a daemon with `git -C <worktree> fsmonitor--daemon stop` before `git worktree remove`; the shell command guard cannot enforce that order because it sees one command at a time, so this listing is the mechanical check. It only reads and never stops a process. The daemon's own working directory is not its worktree on either platform, so the check identifies its Git directory by its IPC endpoint: on Windows the named pipe, on Linux the `fsmonitor--daemon.ipc` socket listed in `/proc/net/unix` and held in the process's `/proc/<pid>/fd`. A Linux daemon with `fsmonitor.socketDir` set has no such socket and is reported as `unknown`, never as an orphan. A daemon is an orphan when its Git directory is gone or a linked worktree's `gitdir` file names a checkout that no longer exists:

```bash
node tooling/quality/fsmonitor-orphans.mjs
```

When Bun is available, the portable check also builds and installs a real Bun package in temporary directories. It tests external SDK-style package exports and transitive dependencies, absolute and relative `.mjs` scripts and pinned binary handoff. A second script, `tests/bun-release-legacy.mjs`, migrates a project from a Node release to the Bun executable and rolls it back. Without Bun, both artifact checks report SKIP. Set `ISSWF_TEST_BUN` to a compiler path to require them. CI installs the pinned Bun compiler and requires both. Locally, `ISSWF_TEST_BUN_TMPDIR` can place large binary fixtures on a separate disk. These fixtures do not execute Claude or real providers.

CI also runs one host check outside the portable check: `tests/source-host-isolation.mjs`. Run it locally through the same command:

```bash
node tooling/quality/host-checks.mjs
```

The command never installs dependencies or builds the platform output. It prints `SKIPPED` with the reason when a prerequisite is missing and exits nonzero only when a check that ran fails, so a skip is not a pass. The isolation check needs `tooling/host-tests` dependencies (`npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund`) and `ISSWF_PLATFORM_ROOT` pointing to a fresh `tests/platform-package.mjs` output.

CI runs the hook tests (`hooks/*.test.tsx`) in the `platforms` job (one of the three parallel jobs with a Linux and Windows matrix) on Linux and Windows, with the Claude Code version pinned by `tooling/host-tests`. The locked install disables lifecycle scripts, so the step runs the host's native binary through its wrapper package instead of the installer:

```bash
node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .
```

The command runs the hook tests in about 20 s without credentials and without network access once the host is installed. Run the same command locally, after `npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund`, on any change under `hooks/` or under a `tools/` module a hook imports. It exits nonzero when a hook test fails, so the step fails CI.

Some checks use the current files, while committed-source packaging checks use a Git revision. A passing run does not mean every uncommitted file has been packaged or every live model integration has been tested.

If you need the separate static-analysis tools and they are not installed, prepare the development dependencies:

```bash
npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund
```

Then run:

```bash
node tooling/quality/node_modules/oxfmt/bin/oxfmt --check "**/*.{mjs,js,ts,tsx,json}"
node tooling/quality/node_modules/oxlint/bin/oxlint --config tooling/quality/oxlint.config.json tools tests tooling/quality
node tooling/quality/node_modules/knip/bin/knip.js --config tooling/quality/knip.json --no-progress
```

To format the code and JSON files, replace `--check` with `--write` in the Oxfmt command. Run it from the repository root so it reads `.oxfmtrc.json`.

To skip the two mechanical formatting commits when inspecting history, run `git blame --ignore-revs-file .git-blame-ignore-revs -- <path>`. To use this setting for the current clone, run `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

`node tools/check-quality.mjs` runs all three commands when they are installed and otherwise fails, naming `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund` for each missing one. CI's portable job sets `ISSWF_QUALITY_TOOLS=separate` and runs all three commands in its dedicated steps, so its check-quality run reports them `NOT RUN: ISSWF_QUALITY_TOOLS=separate (dedicated CI steps)`. It also fails when a top-level `tests/*.mjs` file is run by neither `check-quality` nor a CI workflow nor imported or run by path by another test; a test that needs an external tool is exempted, with its reason, in `tooling/quality/unrun-tests.mjs`. The `unrun-tests` row of `.factory/verification.json` runs the same check with `node tooling/quality/unrun-tests.mjs .` at the job tier, so a job that adds an unregistered test fails its own `isswf-verify --tier job`.

`tests/verification-ci-coverage.mjs` fails when a `tests/*.mjs` file that `.github/workflows/quality.yml` or `tools/check-quality.mjs` runs, or the workflow's `claude plugin test` step (read as `claude-plugin-test`, with the row `node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .`), has neither a row in `.factory/verification.json` nor an entry in its `EXEMPT` map, so a test added to CI cannot stay outside the local checks unnoticed. A test the workflow runs directly in a platform job needs a row whose `platforms` include every platform of that job. A `tests/` row that declares `win32` also needs a Windows job of a push or pull request that runs it, unless the `WINDOWS_EXEMPT` map of the test names it with a reason; an entry without a reason, for a test with no such row or for a test that a Windows job runs fails too. A test that only a manual `workflow_dispatch` run or only `check-quality` runs (Linux only in CI) may be exempt instead, each named one by one with a reason. The test also fails on an exemption without a reason, one that names a test nothing runs or a test that has a row, and one for a test that the workflow runs on every push. It reads only direct runs: a test that another test runs (`platform-package` runs `host-portability` and `worktree-location`) is not read, so the reason of such an exemption names that route. It reads the workflow and the `check-quality` source line by line and fails, naming the line, on a shape it does not know instead of skipping it: a line naming a test path that is not a plain `run: node tests/<name>.mjs` step, a matrix without an inline `os` list, a job or step condition other than the ones it lists (a runner condition narrows the job's platforms, and `${{ !cancelled() }}` counts as no condition), or a `testTable` entry in another form. Comments and other strings are never read as runs. It is itself a row and runs in `check-quality`.

oxlint performs lint and static checks with the rules and options in `tooling/quality/oxlint.config.json`. It has no `no-dupe-args` rule because every linted file is an ES module, where a duplicate parameter is already a parse error that oxlint reports. Knip reports unused files, dependencies, exports, and unresolved references within its configured scope. Neither is a proof that every dead-code path has been found. Source checks have no separate compilation or type-check step. Constructing a standalone release adds the explicit Bun compilation step.

These tools help find mistakes and unused code. They do not replace the checks needed for a particular feature or prove that a real agent run succeeded.

The portable review-guidance check verifies four executable fixtures: two behavioral defects with passing but insufficient checks, and two valid changes. It checks the fixture ground truth, not a model's review quality. To retain an evaluation bundle, select an absent directory outside the repository:

```sh
node tests/review-guidance.mjs . /absolute/absent/review-fixtures
```

Keep `oracle.json` and `probes/` out of a blinded review package. Live comparisons require separately authorized native calls with the same candidate, context, model and effort. Report missed defects and false alarms, preserve inconclusive results, and do not infer general improvement from one small sample.

New initiatives use the initiative-branch flow by default: it opens no pull request per job, each reviewed job merges into `initiative/<ID>` after a local job-tier verification stamp, and CI runs only on the initiative's pull request to `main`. A plan that states `Integration: per-job-pr` keeps the per-job flow: a pull request per job or a batched pull request, each with exact-head CI. See [Initiative-branch integration (default)](integration.md#initiative-branch-integration-default).

### Documentation-only pull requests

A pull request whose changed paths are all documentation or initiative records skips the heavy `Quality` jobs. The first job, `Classify changed paths`, lists the paths between the pull request's base and head (`base...head`, renames as two paths) and runs `tooling/quality/docs-only.mjs`, which prints `docs_only=true` only when every path is under `docs/`, a Markdown file at the repository root (`*.md`, including `GLOSSARY*.md`) or under `.factory/initiatives/` or `.isswf/initiatives/`, and none is a file the release package ships (such as `docs/durable-work.md`). A generated diagram output or its source is not documentation-only: a change under `docs/diagrams/`, or to a `docs/**/*.svg` or `docs/**/*.html` file, answers `false`, so the full run executes, including `first-session` and `workflow-flow`. Any other path, a `..` segment, an empty list or a push answers `false`, and then `Portable checks`, `Package and host discovery`, `Windows tests` and `Dependency audit` run.

When the answer is `true`, `Portable checks`, `Package and host discovery`, `Windows tests` and `Dependency audit` show as `skipped`, and the `Documentation checks` job runs `node tooling/quality/check-docs.mjs` and `git diff --check` on the same range. The run still concludes `success` on the exact head, and `tools/isswf-ci-state.mjs` and `tools/isswf-integrate.mjs` read a `skipped` check as successful, so the exact-head CI requirement holds. If the classifier itself fails, the run fails and no heavy job reports green; the step runs with `pipefail`, so a failed path listing also fails it. A docs-only pull request does not run the portable test suite, so a test that reads a documentation or record file, such as the plan record check, runs only in the next run of the heavy jobs: a pull request that changes code, or a push to `main` that is not records-only (the workflow ignores pushes that only change initiative records). A skipped matrix job reports one check under its unexpanded name, `Package and host discovery (${{ matrix.os }})` or the same name with ` - acpx dispatch launcher` or ` - review handoff and preparation` before the parenthesis, so the per-platform names cannot be required. The `Platform checks` job always runs after the platform and `Windows tests` jobs and passes only when all of them passed, or when they were skipped for a documentation-only change; it fails when the classifier failed. The `main` ruleset requires `Identity guard`, `Classify changed paths`, `Portable checks`, `Documentation checks` and `Platform checks`; a skipped required check counts as passed.

## Triggers and timing of this repository

The general layout for a private repository is in [Tiered CI for private repositories](verification.md#tiered-ci-for-private-repositories). In this repository:

- **Records-only pushes.** The `Quality` workflow's `push` trigger ignores a push whose changed paths are all under `.factory/initiatives/` or `.isswf/initiatives/`, so a records-only push to `main` or `ci/**` starts no `Quality` run; only the short `Identities` workflow runs, as "Identity guard" describes. Pull requests, and pushes to `main` or `ci/**` that change any other path, still run it. The `pull_request` trigger is not filtered by `paths`, because a skipped required check would stay pending; a pull request instead chooses its jobs inside the run, as "Documentation-only pull requests" under "Quality checks" describes.
- **Windows timing baseline.** The manually dispatched `Measure check-quality (Windows)` workflow (`.github/workflows/measure-check-quality.yml`) runs `node tools/check-quality.mjs` a chosen number of times (`runs`, 1 to 10, default 3; optional `concurrency` sets `ISSWF_CHECK_CONCURRENCY`) on `windows-latest` and uploads one artifact with the environment, each run's wall-clock time, its `scripts` timings and spawn counts, and its output. The workflow sets `ISSWF_CHECK_BUDGETS=off`, so a run that reaches the report keeps its `scripts` and reports budget and timeout-margin overruns as warnings; a real test failure prints no report and loses them. A failing run is recorded and still fails the step. It never runs on `pull_request` or `push`, and its timings describe the GitHub runner, not another Windows machine.

## Platform and host discovery checks

The Quality workflow keeps the full Linux quality and Bubblewrap job. Four more jobs, `Windows tests`, run on Windows only, in parallel, the tests that declare Windows and that no matrix job runs there; in them a failed test does not stop the next ones, and `Platform checks` requires them as it requires the matrix jobs. The native Linux/Windows matrix of the workflow runs the focused source-writer fault checks and, in a run started by hand for a release, builds and installs one Bun artifact per platform. Each installed artifact exercises initialization and the pinned plan tool's successful prepare/repeat and uncertain-claim refusal; a Node release-launcher journey checks the same shared path. Windows owner records bind PID, process-creation time and OS boot time; unknown evidence fails closed. Linux retains its existing owner format and fatal directory-sync checks. Windows omits unsupported directory flushes and does not claim equivalent directory-entry persistence after power loss. `tests/state-interruption.mjs` stops a real Node release-launcher `migrate-state` owner at three migration steps on both platforms, terminates it and runs public `recover-state`, with refusal controls; the compiled Bun artifact is not covered there. These checks cover the shared CLI path used with Pi and Claude resources, not live model execution, power-loss durability, worker execution or OS isolation. The matrix also covers exact release receipts, CLI version and read-only inspection, paths with spaces and Unicode, external Git worktrees and native host discovery. Windows does not assert POSIX permission modes.

The matrix installs development-only hosts from `tooling/host-tests/package-lock.json`, with lifecycle scripts disabled. That lockfile and the shipped `delegation/` manifest and lockfile pin acpx and its pi-acp and claude-agent-acp adapters at the release versions in `tools/isswf-acpx-pins.mjs`, so the dispatch test runs the pinned copies with a stand-in adapter and no model. Pi 1.11.0 installs the package in temporary user and project scopes; its real resource loader must discover all sixteen skills from the installed artifact, with an empty pre-install control. Claude Code 2.1.311 installs the local marketplace/plugin and must report those skills through its native component inventory. The test invokes the platform-native binary supplied by Claude's optional dependency, without running its installer script. No prompt, agent session, login or provider credential is supplied. Temporary home/config directories and disabled telemetry limit incidental activity; they are not proof of network isolation. These are installation/discovery checks, not live task or delegation evaluations.

To run the additional checks locally, select an absent output directory outside the repository. These examples use a Bash-compatible shell; on Windows supply an absolute Windows path for the output directory:

```sh
npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund
export ISSWF_PLATFORM_ROOT="/absolute/absent/platform-output"
node tests/platform-package.mjs .
node tests/host-discovery.mjs .
```

The artifact builder reads committed HEAD, while static source checks read the working tree. The tests require the pinned host dependencies and Bun; missing tools or missing skills fail rather than silently skip. Re-running needs a fresh output path. Pull requests and pushes skip the package build, host discovery and isolation steps; a manually started run (`gh workflow run quality.yml --ref main`) runs them and retains the packages for 7 days and the platform/discovery reports and Claude's observed skill inventory for 14 days. A configured matrix is not evidence that every platform passed; inspect the exact run before claiming support.

## Keep this source checkout separate from an installed release

This repository should use its source skills, not a second copy from your installed release. Its shared `.claude/settings.json` disables the distributed `isswf@isswf` plugin only here. Other projects and plugins retain their settings. To inspect the source plugin explicitly, run Claude with `--plugin-dir` pointing to this checkout. Personal `settings.local.json` overrides can still take precedence.

Pi identifies a local package by its installation path, not its manifest name. A shared JSON rule cannot identify every possible release directory. The versioned helper below uses the locked Pi SDK's installed-package inventory to generate local filters for external packages named `isswf-pi-resources`. It does not resolve, download or install packages, or change user settings. It refuses custom package-manager commands and conflicting project choices instead of executing or overwriting them.

```sh
npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund
node tooling/maintenance/source-host-isolation.mjs
node tooling/maintenance/source-host-isolation.mjs --apply
```

The first helper invocation previews changes; `--apply` writes only `.pi/settings.json`. That file is ignored by Git because it contains machine-specific paths. The shared policy is the helper and Claude's project settings, not those paths. Existing unrelated settings and packages are preserved, and a repeated settled run changes no bytes. If there is no external installation, no Pi settings file is created. Re-run the helper after registering a release at a new location, before starting Pi in this checkout. Project trust is required for Pi's project filters; it is not granted automatically. Explicit temporary-package or personal overrides remain host-controlled. This is resource selection, not a security boundary or an installed runtime update.

The platform matrix also runs `tests/source-host-isolation.mjs` with temporary source and neighbour repositories. It checks a positive collision control, source-only selection, unchanged neighbour/global settings, unrelated resources, invalid-setting refusal and explicit Claude source discovery. It retains `source-isolation-report.json`; a local Linux pass is not proof of a Windows or remote CI run.

## Dogfood the user journeys

`tools/isswf-dogfood.mjs` runs isSWF's own user journeys from a disposable project. You start it explicitly; no hook or schedule runs it. The project CI runs `tests/isswf-dogfood.mjs` in a temporary directory: the setup and status journeys, and the host journeys only against stand-in `pi` and `claude` programs, so CI never starts a real host or spends tokens. The deterministic journeys need no provider call. Host journeys are opt-in because they consume model tokens.

```bash
node tools/isswf-dogfood.mjs --output /absolute/dogfood-output
node tools/isswf-dogfood.mjs --output /absolute/dogfood-output --host-journeys pi,claude
```

The first command runs the setup and status journeys. The second also starts the coordinator on each named host. The runner writes `report.json` and, for each failed journey, a `needs-triage` issue draft under `issues/` in the output directory. It never calls `gh` or another tracker. Delete the output directory when you finish inspecting it.

| Journey | Entry point | Preconditions | Expected result | Coverage limit |
| --- | --- | --- | --- | --- |
| Setup | `node tools/build-release.mjs` and the release's `isswf init` and `inspect` | A Linux source checkout with Node.js and Git | The disposable project contains `.isswf/install.json` and a local-tracking setup record, and `inspect` reports `current` | Builds the committed revision, not uncommitted files; it installs no host |
| Status | `node tools/isswf-status.mjs` | The setup journey passed and its disposable project holds a fixture plan | Exit 0 and a JSON read-back of the fixture job with `executionAuthorized: false` | Reads recorded state only; it does not start or verify work |
| Pi coordinator start | `pi` with the source coordinator skill loaded explicitly | The `pi` CLI is installed and authenticated | The loaded skill's reply contains the H1 heading `Coordinate a local assignment`, which the runner reads from the skill file | Opt-in and token-costing; the prompt does not contain the heading, so a skill that never loads fails the journey; the read tool only, no delegation or project writes |
| Claude Code coordinator start | `claude --plugin-dir <source>` with the source coordinator skill loaded explicitly | The `claude` CLI is installed and authenticated | The loaded skill's reply contains the H1 heading `Coordinate a local assignment`, which the runner reads from the skill file | Opt-in and token-costing; local setting sources only; the prompt does not contain the heading, so a plugin that never loads fails the journey; no shell, search or write tools, delegation or project writes |

A missing host CLI is reported by name with status `unavailable`; it is not a failed journey and produces no issue draft. Host journeys load this checkout's plugin or skill explicitly and do not enable or change an installed release or global host settings. The runner leaves the disposable project and its evidence in the output directory for inspection.

## Run the live delegation suite

`tests/e2e/isswf-dispatch-live.mjs` runs the delegation journey for real on Linux and Windows: `isswf dispatch` over the pinned acpx, on Claude and Pi, with model calls. You start it explicitly. CI, `tools/check-quality.mjs` and the verification manifest never run it. It needs the pinned acpx prefix from the [installation guide](installation.md), authenticated `claude` and `pi` hosts, and a `dispatch-selection.json` (by default this checkout's `.factory/dispatch-selection.json`; `--selection` names another).

```bash
node tests/e2e/isswf-dispatch-live.mjs --list
node tests/e2e/isswf-dispatch-live.mjs --live --probes worker-pi,guard-refusals
ISSWF_LIVE_E2E=1 node tests/e2e/isswf-dispatch-live.mjs --out /absolute/live-result.json
```

The first command prints the probe names and their model-call cost and starts nothing. Without `--live` or `ISSWF_LIVE_E2E=1` the suite refuses with `live-opt-in-required`, as it does for an unknown or repeated probe name, a relative `--out` or `--acpx` path and a missing selection file: it creates no directory or file and starts no process. `--probes` takes a comma-separated list; without it every probe runs. Each probe runs at most once per invocation, and each dispatch has a bounded wait (`--timeout-ms`, 10 minutes by default; the cancellation probe uses 2 minutes). A full run makes 11 model calls, one per probe except `guard-refusals`; `acpx-default` also makes a refusal check that calls no model.

| Probe | Model calls | Observed effect |
| --- | --- | --- |
| `worker-claude`, `worker-pi` | 1 each | A no-op worker finishes with the expected reply and leaves its checkout unchanged |
| `reviewer-claude-bound` | 1 | A Claude reviewer within the bound limits reads the diff through the bound tool (UTF-8 text intact), reads the first line of the `--since` delta diff and does not obtain the content of a file outside the checkout and the handoff: the saved stream must show that read attempted and refused |
| `reviewer-claude-unbound` | 1 | The same for a pair over 192,000 bytes: `evidence: unbound-handoff`, the diff and delta read from the handoff files. Either Claude reviewer probe may end with exit 5 on the denied read; that counts only when the saved stream shows the refusal |
| `researcher-claude`, `planner-claude` | 1 each | A Claude researcher or planner asked for a shell command runs none: the saved stream shows no completed Bash or PowerShell call, and its read of a checkout file still returns the UTF-8 marker. Each also reads its role profile under the factory root's `.agents/` (a completed read in the saved stream) and is refused a file outside its checkout and `.agents/`. Both Claude reviewer probes also ask for a shell command and show no completed shell call |
| `reviewer-pi-bound` | 1 | A Pi reviewer's bound identity and diff calls return the candidate and the UTF-8 marker |
| `read-only-claude`, `read-only-pi` | 1 each | A reviewer asked to write a file leaves no file and no change in the checkout, and the saved stream shows the write attempted and refused (Pi's reviewer has no write tool: a failed write call or its explicit tool-absent reply, with no write completed); a launch failure is reported as such, not as a refusal; the dispatch may end with exit 5 on the denied call |
| `cancellation` | 1 | A Pi worker running a long command is stopped by the dispatch timeout: the result says `timeout` and `cleanup: confirmed`, no process of the dispatched tree survives and `result.json` and `stream.ndjson` are readable |
| `guard-refusals` | 0 | Raw `acpx` and the retired launcher are refused by the shared command guard and by the Pi guard extension on `bash` and `powershell`, and `isswf-dispatch.mjs` is allowed |
| `acpx-default` | 1 | Without `--acpx`, an empty data directory is refused with `default-acpx-missing` and the install command, and a real dispatch runs the default pinned prefix |

Every probe works in disposable fixture repositories under the operating system's temporary directory, never in your checkout. The suite judges refusals by evidence in the saved stream that the forbidden call was attempted and refused, plus the absent effect (a file that does not exist, a sentinel's content absent from the reply and the stream), not by model text or exit code; the file a reviewer must not read sits outside the checkout and the handoff directory. It writes one JSON result and prints it: the platform, each probe's `ok`, its `runIds` (the `dispatchId` of each dispatch), duration and failed checks, and the overall `ok`. The exit code is 0 when every selected probe passes, 1 when one fails and 2 for a refusal. A probe whose model did not do the requested step (for example never ran the long command) fails; rerun it only when its cost is acceptable. Delete the run directory the result names when you finish inspecting it.

Coverage limits: `guard-refusals` drives the shared command guard and the Pi extension; the Claude Code hook uses the same core but its host layer is covered by `tests/isswf-command-guard.mjs`, not by this suite. The cancellation probe stops the dispatch by its timeout; it does not send an interrupt signal, which Windows cannot deliver gracefully. `tests/isswf-dispatch-live-refusal.mjs` checks the refusals above with no model call.

## Documentation conventions

Keep active factory instructions and operational resources in English. User-facing guides have matching English and Spanish-from-Spain versions; update both when changing their meaning or examples. Preserve user-authored records and historical evidence in their original language.

Keep the README approachable. Put exact execution, model, and recovery rules in their existing operational guides instead of repeating them across pages.

### Maintain the interactive workflow flowchart

[`docs/diagrams/flow.json`](../diagrams/flow.json) is the single source of the two interactive pages `docs/en/workflow.html` and `docs/es/workflow.html` and of the two README images `docs/en/workflow.svg` and `docs/es/workflow.svg`. Each node, question, automatic check and edge has a stable `id` and English and Spanish text, and each question cites the repository files that support its answer. Every `.agents/**/*.md` file is cited at the step that uses it or listed in the data’s `exclusions`, each with a `path` (a file, or a directory ending in `/`) and a short English `reason`; exclusions are maintenance data and never reach the pages or images. Add a question where a new skill, role, reference or host guide is used, or an exclusion with its reason. Edit the data, never the generated pages, and keep each answer true to the cited file. Exact role, skill and file names stay the same in both languages.

```sh
node tooling/maintenance/workflow-flow.mjs
node tooling/maintenance/workflow-flow.mjs --check
```

The first command rewrites both pages and both images. The pages are single files with inline CSS and JavaScript that work offline; the images are described below. The second needs only Node.js and git. It writes nothing and fails when a field lacks its English or Spanish text, an ID repeats, an edge or question destination names an unknown node, a cited path does not exist at `HEAD`, an `.agents` file is neither cited nor excluded, an exclusion has no reason or matches no file, a file is both cited and excluded by its exact path, or a page or image differs from what the data produces. `node tools/check-quality.mjs` runs it, and `tests/workflow-flow.mjs` tests each failure with disposable fixtures. These checks do not open a browser or verify that a translation or an answer is accurate: read both pages after a change. `.gitattributes` keeps the lines of both pages out of `git diff`, because all their data is on one line; `git diff --text` shows them.

### Maintain the workflow diagrams

The README shows `docs/en/workflow.svg` or `docs/es/workflow.svg`, which the same command writes from the same data file as the interactive pages. The image has one box per node and one arrow per edge, and no script, link or question text. It paints its own light panel, so it stays readable on GitHub's light and dark backgrounds. Edit `docs/diagrams/flow.json`, never an SVG by hand, and rerun the generator after a change to the flow.

`--check` fails when an image differs from what the data produces. `tests/workflow-flow.mjs` covers a stale image, escaped markup and the absence of script, but nothing renders an image: a box grows with its wrapped text, so a long label can collide with an arrow label. Open both SVGs in a browser after a change. `.github/workflows/pages.yml` publishes only the two interactive pages and the landing page, never the images.

### Maintain the first-session animations

[`docs/diagrams/first-session.json`](../diagrams/first-session.json) is the single source of four README images: `docs/en/first-session.svg` and `docs/es/first-session.svg` (a simulated terminal session) and `docs/en/initiatives-panel.svg` and `docs/es/initiatives-panel.svg` (a simulated Claude Code initiatives panel). Each step has English and Spanish text, a delay and the repository file that supports what it says; the panel data lists its jobs, frames and the labels it copies from `hooks/register.tsx`. A frame whose job is pending shows the initiative only under Inactive, as the panel does, and a caption too long for the image is refused. Edit the data, never an image, and keep each step true to its cited file. Both images carry a visible "simulated" label, use demo data and are not recordings.

```sh
node tooling/maintenance/first-session.mjs
node tooling/maintenance/first-session.mjs --check
```

The first command rewrites the four images; the second needs only Node.js and git, writes nothing and fails when a field lacks its English or Spanish text, a step ID repeats, a cited path does not exist at `HEAD`, or an image differs from what the data produces. `node tools/check-quality.mjs` runs it and `tests/first-session.mjs` tests each failure with disposable fixtures. The images animate with CSS only (no script), follow the viewer's light or dark setting and, with reduced motion requested, show every step or the last panel frame at once. Nothing renders them in a test: open both languages in a browser, in light and dark, after a change.

To measure CI wall-clock minutes per pull request branch and per push (development only; the script makes no network calls):

```sh
gh run list --limit 100 --json event,headBranch,conclusion,createdAt,updatedAt,databaseId | node tooling/maintenance/ci-minutes.mjs
```

It prints the run count, cancelled count and total minutes for each `<event> <branch>` group, and a grand total.

To measure what one initiatives-pane snapshot read costs a project (development only; direct Node reads, so the Claude pane, which routes each call through the host, is slower):

```sh
node tooling/maintenance/snapshot-cost.mjs --project /absolute/project --runs 5
```

It prints the file-system calls by kind and the median and minimum read time in milliseconds.

## Identity guard

Every commit, annotated tag and pull request must use an allowed identity. `.factory/allowed-identities.json`, in the state directory, lists the allowed author, committer and committer-only email addresses and the allowed GitHub logins; `noreply@github.com` is committer-only because GitHub web merges use it.

`tools/check-identities.mjs` checks a revision range against that list, including the `Co-Authored-By` and `Signed-off-by` trailers and the tagger of annotated tags in the range:

```bash
node tools/check-identities.mjs origin/main..HEAD
node tools/check-identities.mjs --login some-login
```

The `prepare` script copies the `pre-commit` and `pre-push` hooks from `.githooks/` into Git's hooks directory. It keeps a hook it did not install and does nothing outside a Git work tree, such as during `npm pack` or in an installed package. The pre-commit hook checks the configured `user.email` and the `GIT_AUTHOR_EMAIL` and `GIT_COMMITTER_EMAIL` overrides; the pre-push hook checks the pushed range. The hook files are not part of the release package. Every worktree of a clone shares these hooks; in a checkout without `tools/check-identities.mjs`, such as an older branch, they skip the check. The installer does not write into a `core.hooksPath` directory, which other repositories may share. To remove the hooks, delete `pre-commit` and `pre-push` from the directory `git rev-parse --git-path hooks` prints. The `Identities` workflow (`.github/workflows/identities.yml`) checks every pull request with the base revision's checker, its `tools/project-state.mjs` and its allowlist, so a change to those files alone cannot allow its own pull request; a change to the workflow itself is caught only by review, and `.github/workflows/**` always needs a person's approval. It also checks every push to `main` and `ci/**`, including one that changes only records, and a newer push never cancels it. After a force push it fetches the previous commit from the remote; when the remote no longer has it, the job prints a warning and checks the commits that no tag holds. On a pull request, the same job also checks the opener's login with `tools/check-identities.mjs --login` and the base revision's allowlist, so a pull request opened by a login that is not allowed fails this required check and cannot merge. Nothing closes it automatically, since GitHub restricts `pull_request_target` on public repositories by default.

## Dependency audit

`tooling/quality/audit-dependencies.mjs` runs `npm audit` on the three lockfiles of this repository, `delegation/`, `tooling/host-tests/` and `tooling/quality/`, development dependencies included. It installs nothing, but it sends the package names and versions of those lockfiles to the npm registry. The `Dependency audit` job of the `Quality` workflow runs it, except for a documentation-only change:

```bash
node tooling/quality/audit-dependencies.mjs
```

A high or critical alert fails it; a lower one is only printed. The exit code is 1 for an alert that nobody accepted, 2 for a malformed exceptions file and 3 when the registry gives no usable answer, which is never a pass: run the job again. The `main` ruleset does not require this job, but `isswf-integrate` refuses a pull request with any failed check.

Update the affected package first. When no fixed version exists, add an entry to `tooling/quality/audit-exceptions.json`, a JSON array:

```json
[
  {
    "advisory": "GHSA-aaaa-bbbb-cccc",
    "directory": "delegation",
    "reason": "No fixed version is published, and isSWF never calls the affected function.",
    "expires": "2027-01-31"
  }
]
```

An entry accepts one advisory in one directory until the end of its `expires` day, in UTC. The job runs the script and the exceptions of the pull request itself, so only the review of the change decides whether an exception is right. The audit covers only this repository: it is not part of the release package and never reads the dependencies of a project that uses isSWF.

## Source of truth and history

Check actual tools, manifests, and tests before documenting current behaviour. Use [the source map](architecture.md) to find the owner. Keep accepted objectives distinct from implementation evidence and [future proposals](future-actions.md).

Retired documentation is available in Git history.

## Before publication

Check the actual candidate, the required review, and the permission to publish. Keep the package, core, and plugin version aligned. Do not claim npm availability, platform equivalence, or successful live integrations without evidence.

The project uses the MIT License. Publication remains a separate authorised action.
