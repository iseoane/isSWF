# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J005, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J005.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j005-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a project declares its own locked installs as exact commands in `<state>/project-guards.json`, the package guard of every host allows them and `isswf-worktree prepare` runs them, and the refusal of a package install names what that project allows.
- Why this work is needed: In a project other than this one the guard refuses every install, and the refusal tells the reader to run oxlint and Knip under `tooling/quality`, which that project does not have. `isswf-worktree prepare` installs nothing there. The guard also lets many commands that fetch packages pass. These are findings 2 and 6 of the audit, and the coordinator reproduced them.
- Size: M, the command guard on every host and the worktree preparation; three correction cycles
- Indicative time: about 35 minutes, a guide and not a limit. Source: J001 and J002 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-command-core.mjs` is pure text over words, with no Node built-ins, because the Claude plugin hook imports it: `PACKAGE_REASON`, `LOCKED_PREFIXES`, `lockedInstall`, `INSTALLERS`, `ALWAYS`, `acquires`, `packageAcquisition`, `guardCommand`. Its segments drop environment assignments and wrapper prefixes such as `sudo`, so a comparison must see them again.
  - Callers of `guardCommand`: `hooks/register.tsx` (the Claude plugin hook, no Node built-ins, Git through `gitRun`) and `shellCommandDeny` in `tools/isswf-shell-guard.mjs`, which `shellCallDecision` runs for the Claude worker, Codex, OpenCode and Pi hooks. Both call it only in a checkout that uses isSWF.
  - `targetDir` in `tools/isswf-branch-guard-core.mjs` gives the directory a segment runs in. `tools/isswf-base-branch.mjs` gives the base branch and its remote-tracking ref.
  - `parseProjectGuards` in `tools/isswf-gate-tamper-core.mjs` parses the file and refuses an unknown key, so `lockedInstalls` is refused today. `tools/isswf-gate-tamper-changes.mjs` reads it for the merge gates.
  - `tools/isswf-worktree-core.mjs` `LOCKED_INSTALLS` and its install loop, with `run`, `exists` and `npmCommand` injected by `tools/isswf-worktree.mjs`.
  - A new tool file must be added to `tools/factory-package.mjs`, to the package test and to the check lists; `isswf-verify --stale` names the manifest entries.
  - Guides: `docs/en/operations.md` (Shell command guard, Job integration), `docs/en/reference.md` (Package-acquisition refusal) and their Spanish mirrors, `.agents/skills/isswf-setup/SKILL.md`, `.agents/skills/isswf-coordinator/references/dispatch.md`, `.agents/roles/references/worktrees.md`.
  - Tests: `tests/isswf-command-guard.mjs`, `tests/isswf-worktree.mjs`, `tests/isswf-gate-tamper.mjs`, `hooks/register.test.tsx`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the guard is tested with this repository's own paths; nothing tests it in a project of another language.
  - Build: the package allowlist names each tool file.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: two callers and `prepare` need the declaration; it is read and parsed by one shared function.
- Included paths or behavior:
  1. `project-guards.json` accepts an optional `lockedInstalls`, a list of exact commands. Each one is a single command of plain words, with no shell operator, quote, expansion, redirection, environment assignment or wrapper prefix, so that it can run without a shell parser on Linux and Windows. The parser refuses any other entry with `project-guards-invalid` and its reason.
  2. The guard and `prepare` read the file from the base branch of the repository: the remote-tracking ref of `isswf.baseBranch`, or the local branch when there is no such ref. They never read the working tree or the job branch, so a job cannot allow its own install. The guard reads it only after a command was found to fetch packages, so other commands cost nothing more.
  3. The guard allows a segment only when its words, before anything is dropped, equal a declared command and it runs at the root of a checkout of that repository, a linked worktree included. A redirection of its output may follow. Every other segment of the same command is still judged.
  4. When the file is malformed or Git cannot read it, the declaration allows nothing and the refusal says why. The installs of isSWF itself, `npm ci` in `tooling/quality`, in `tooling/host-tests` and in the pinned delegation prefix, keep working in both cases and before any file is on the base.
  5. The refusal lists the installs declared in the project where it runs, or says how to declare one when there are none. It names the two `tooling/` installs only when the base holds their lockfiles, and it names no lint or dead-code command.
  6. The guard also refuses `npm update` with its aliases, `npm create`, `npm init <package>`, `cargo install`, `go install`, `go get`, `pipx`, `poetry add` and `install`, `uv add` and `sync`, `bundle install` and bare `bundle`, `gem install`, `composer install`, and `dotnet add package` with or without a project operand.
  7. `isswf-worktree prepare` runs each declared install at the root of the new worktree after its own two, and reports each one with its command and status. A malformed file refuses before anything is created. On Windows a command that is a `.cmd` shim runs too.
  8. The guides describe the list next to the other two, with an example that is not npm, recommend the flags that keep the lockfile fixed and turn install scripts off, and state what the guard cannot see: it compares the command and not the lockfile, and it does not see an install inside a script, an alias, a Makefile or a package manager it does not know. The setup skill offers the list in the question it already asks about this file, and writes it only from the operator's answer.
- Explicit exclusions: a declaration file for this repository, the `node_modules` links of review worktrees (`tools/isswf-review-deps-core.mjs`), new flags of the merge gates, a sandbox for installs, `REVIEW.md`, and the example projects of J009.
- Acceptance criteria:
  1. In a Python project with `.isswf/` whose base declares `poetry install --no-root --sync`, that command passes at the root of the primary checkout and of a linked worktree. It is refused with one more or one fewer word, with an environment assignment or `sudo` before it, in a subdirectory, and after `cd` to another repository. Shown on a real Git fixture through `shellCallDecision` and through the plugin hook.
  2. A job that adds a command to the file in its worktree or on its branch does not get it allowed.
  3. Each malformed shape allows nothing and the refusal states the reason; isSWF's own installs still pass. The merge gates still refuse it with `project-guards-invalid`, and still read `ciPaths` and `qualityPaths` when `lockedInstalls` is present.
  4. The refusal in that Python project names its declared install and contains no `tooling/`, `oxlint` or `knip`. With no declaration it says how to declare one.
  5. Each command of the sixth scope item is refused. `npm init -y`, `cargo build`, `go build`, `go test`, `poetry run`, `uv run`, `bundle exec`, `gem list`, `composer dump-autoload` and `dotnet build` are not.
  6. `isswf-worktree prepare` runs the declared installs of the base at the new worktree's root and reports them. A failing one is `install-failed`, and a malformed file creates no branch and no worktree. The Windows command form is tested with the injected runner.
  7. A repository without isSWF gets no refusal for any of these commands.
  8. The English and Spanish guides say the same, and the example in them parses.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-worktree.mjs .`
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/isswf-branch-guard.mjs .`
  - `node tests/isswf-integrate-refusals.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/release-package.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-command-guard.mjs .` for the declared install and the new refusals. The worktree part may have its own pair; if it does not, the attempt says why.
  - isswf-writing: the guides stay readable for people.
  - isswf-security: the declaration is project input that lets a command through a guard. The attempt says who can write it, from which ref it is read, what a hostile or broken file can and cannot do, and which rewritings of a command were tried against the comparison.
- Methodology considered:
  - isswf-writing: selected: the job changes two guides in two languages and three instruction files
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: the project file gets a new list that three readers share
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the command core is a pure function with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: project input decides which install passes a guard
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: the one place that reads the declaration. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a route by which a job allows its own install, for a command that passes the comparison and runs something else, for a host whose guard does not read the declaration, and for text that is true only in this repository. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: unit cases for the parser and the command core, and cases on Git fixtures of a foreign project for the guard and `prepare`; the review reads the wording of the guides. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 501c6afe05d90824197c05351a7112b8de90b8de
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J004, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j005-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J005/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j005-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 4 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
