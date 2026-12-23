# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J015, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J015.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Corrections of the full audit", in which the operator approves this job.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j015-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0127-J015-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a new user of any project learns, before the first initiative, what the default flow needs and sets it, and no guide or factory instruction contradicts another or the tools.
- Why this work is needed: The full audit (J011, A001, area C) found that the first-use path does not say that the default flow needs a remote, CI and the records-only grant (C-F3, C-F4) nor how to set the base branch (C-F1), that two guides disagree on who decides the merge into the base (C-F2), that the coordinator skill shows a command that the default flow refuses (C-F5), that `docs/source-activation.md` describes a package that no longer exists (C-F6), and a list of minor contradictions.
- Size: M, corrections of text in the first-use path, the guides and the shared instructions, in two languages
- Indicative time: about 50 minutes, a guide and not a limit. Source: J007 of this initiative, which changed the guides in both languages.

## Scope and acceptance

- Impact map: read at the target base.
  - First use: `README.md` and `README.es.md` (prerequisites and first steps), `docs/en/installation.md`, `docs/en/getting-started.md` and their mirrors in `docs/es/`, and `.agents/skills/isswf-setup/SKILL.md` with its references. None names `isswf.baseBranch`. The setup skill offers the grant `Records-only direct push` as optional "Without it, records take the pull request path", and no tool has that path: `integrate` and `close` refuse with `records-push-not-granted`.
  - What the tools do: `tools/isswf-base-branch.mjs` (`resolveBaseBranch`, used by the guards since J014, takes the branch that the remote's `HEAD` names when the remote has no `main`; the command-line tools read only the key), `tools/isswf-ci-state-core.mjs` (no checks is `pending` and never `success`), and `tools/isswf-integrate.mjs` (the refusals `records-push-not-granted`, `pr-not-accepted`, `initiative-branch-not-found` and `ci-not-green`).
  - Who decides the merge into the base: `docs/en/operations.md:35` and its mirror say that it waits for the operator. The coordinator's `SKILL.md` ("What an operator start grants"), `references/closing.md`, the README and `docs/en/reference.md` say that an initiative start covers it on green CI. The second group is the behavior. `docs/en/installation.md` (about line 206) and the setup skill (about line 135) say only that a feature start never merges.
  - `.agents/skills/isswf-coordinator/SKILL.md`, section 6: the `integrate` command shows `--pr <n>`, which only a plan with `Integration: per-job-pr` accepts. `references/integration.md` says it right.
  - `docs/source-activation.md`: the counts of skills, templates, extensions and the import closure. The facts are in `package.json` and `tools/factory-package.mjs` (`nativePiResources`, `installedToolNames`, `materialize`).
  - Minor points, each to be confirmed in the code before it is changed: `.agents/hosts/claude-code.md` and `pi.md` name `docs/installation.md` for the acpx install, which `docs/en/installation.md` holds; `docs/en/operations.md` says "No public release is assumed"; `docs/en/installation.md` (about lines 212 and 214) says that setup records a version pin and asks to migrate `.factory/`, against the setup skill; `docs/en/reference.md` (about line 235) and `docs/durable-work.md` (line 13) show a `templates/` folder in the project's state directory; `.agents/roles/references/planning.md` (about line 35) and `docs/issue-intake.md` (about line 48) name commands that exist only in this repository; the skill isswf-handoff does not describe `--since`; `.agents/roles/references/delivery.md` (about line 23) and the skill isswf-pr differ on the language of an issue or PR; the acpx install steps in `docs/en/installation.md` (about line 67) have no command block; the coordinator's `SKILL.md` and `getting-started.md` cite `REVIEW.md` as if every project had one; `docs/en/getting-started.md` writes `main` as the only base branch.
  - Checks that read these files: `tests/stale-statements.mjs`, `tooling/quality/check-docs.mjs` with `tooling/quality/guide-references.mjs`, the package tests and `tests/isswf-foreign-projects.mjs`.
- Quality inventory:
  - Lint: only if a test changes.
  - Tests: the documentation checks compare structure and links, not meaning, so the review reads the meaning.
  - Build: no packaged file is added or removed.
  - Dead code: not in scope.
  - Duplicated logic: a rule is stated once and the other pages link to it.
- Included paths or behavior:
  1. The first-use path says before the first initiative, in one place that the README and the installation guide link to, what the default flow needs: a GitHub remote with permission to push, a CI workflow that runs on pull requests, the records-only grant, and the base branch when it is not `main`. For each one it says what happens without it (the refusal the user would see) and what to do. It says plainly that a project without a remote or without CI cannot finish an initiative in that flow.
  2. Setup checks the default branch of the remote, and when it is not `main` it sets `git config isswf.baseBranch <branch>` as part of the setup the operator accepts, and says so. The key is local to each clone, and the guide says that too.
  3. Setup presents the records-only grant as needed by the default flow, still as a decision of the operator, with the real result of a no. The promise of a pull request path for records is removed in every place that makes it.
  4. Every guide says the same about the merge into the base: an initiative start covers it on green CI, a job start and a feature start do not. The rule has one home and the others link to it or repeat it in the same words.
  5. The coordinator skill shows the `integrate` command without `--pr` and says when the flag applies.
  6. `docs/source-activation.md` describes the package that `materialize` and `install-tools` write today, with no count that a new file would make false.
  7. The minor points of the impact map that the code confirms are corrected, each in the smallest change. A point that the code does not confirm stays, and the attempt says so. A command that only works in this repository is marked as such or replaced by the project's own check.
  8. Both languages say the same, with the same headings, commands and links. The Spanish is natural Spain Spanish. Statements that became false go to `tooling/quality/stale-statements.json`, and `CHANGELOG.md` has one entry under "Unreleased" for what a user of a release notices.
- Explicit exclusions: `REVIEW.md`, `.agents/roles/references/feature-delivery.md`, the release procedure and its skill, any change of behavior in `tools/`, a pull request path for records, support for a project without CI, performance, and new guides.
- Acceptance criteria:
  1. A reader with a project on `master`, without CI, and who would decline the grant, learns from the first-use path what will not work in each of the three cases and what to do, before starting an initiative.
  2. The setup skill holds the step that sets `isswf.baseBranch`, with its condition, and does not set it when the default branch is `main` or when the key exists.
  3. No packaged file, README or guide says that records can take a pull request path or that an initiative's merge waits for the operator.
  4. Each command shown in the changed text exists and is accepted in the flow the text describes.
  5. The attempt lists each minor point with the code or text that confirms it and what was changed, or why not.
  6. The text holds in a project that is not this repository: with `.isswf/`, another base branch, another language and no `REVIEW.md`.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `node tests/stale-statements.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-writing: the reader and purpose of each changed page, and where each rule has its one home.
- Methodology considered:
  - isswf-writing: selected: the job changes user guides and agent instructions in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: not selected: the work changes text, which the documentation checks read
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: none beyond the skill: no code changes.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review reads the first-use path as a new user of a foreign project, checks each statement against the tools, compares the meaning of both languages, and looks for the same rule stated in two ways. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the documentation checks cover structure, links and known stale sentences; the meaning needs the review. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d89e0bb0999f736567127f3d46a20dc83b9c842a
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J013 and J014, whose behavior the guides describe.
- Exclusive writable checkout or worktree: `i0127-j015-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J015/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j015-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
