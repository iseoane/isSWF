# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J009, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J009.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j009-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J009-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a change that works only in this repository fails a check on Linux and Windows, and the rules for authors and reviewers ask for a project of another kind.
- Why this work is needed: isSWF is installed in other people's repositories, but its guards were tested with this repository's own paths, language and CI. The audit found several defects of that class, and the operator asked how to stop missing them.
- Size: M, one test over several example projects that runs the guards and tools of J001 to J005, and one rule in two guides for agents
- Indicative time: about 35 minutes, a guide and not a limit. Source: J001 and J002 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `shellCallDecision` in `tools/isswf-shell-guard.mjs` is the shared entry of the Claude worker, Codex, OpenCode and Pi guards. `tools/isswf-worktree.mjs prepare`, `tools/isswf-verify.mjs`, `tools/isswf-record-check.mjs`, `tools/isswf-handoff.mjs`, `tools/isswf-flow.mjs` and `tools/isswf-status.mjs` are the command-line tools a project runs.
  - The weakened tests, CI paths and quality paths of any project are found by `tools/isswf-gate-tamper-core.mjs` and `tools/isswf-gate-tamper-changes.mjs`, with the additions of `<state>/project-guards.json` (J002). The declared installs are read by `tools/isswf-locked-installs-core.mjs` (J005).
  - The refusal texts live in the guard cores, such as `CI_REASON` and `packageRefusal` in `tools/isswf-command-core.mjs` and `declaredNote` in `tools/isswf-locked-installs-core.mjs`. Some name `tools/...`, `docs/en/...` or `.agents/...`, which exist in the installed isSWF and not in the project.
  - Existing cases with foreign projects: `tests/isswf-gate-tamper.mjs`, `tests/isswf-command-guard.mjs` and `tests/isswf-worktree.mjs`. `tests/support/git-fixture.mjs` starts every fixture repository; `tests/fixture-repositories.mjs` enforces it.
  - A new test must be in the table of `tools/check-quality.mjs`, in `tooling/quality/test-budgets.json`, in `.factory/verification.json` with its `covers`, and in the Windows steps of `.github/workflows/quality.yml`. `tests/unrun-tests.mjs`, `tests/verification-covers.mjs` and `tests/verification-ci-coverage.mjs` report what is missing.
  - `AGENTS.md`, "Verification and delivery", and `REVIEW.md`, "What failure looks like here".
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: each guard has its own cases; no test runs the whole set in one foreign project.
  - Build: the test and its fixtures stay out of the package.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: do not repeat the cases of the guard tests; use one or two per guard and project, through the entry the hosts use.
- Included paths or behavior:
  1. One test builds three repositories in a temporary folder: a Python project with GitLab CI and a Java project with Jenkins, both with `.isswf/`, and a repository without isSWF. They have realistic files of their language and none of this repository's folders, such as `tooling/`, `tools/`, `.agents/` or `.factory/`.
  2. In the two projects with isSWF it checks, through the entries above: a weakened or deleted test and a CI change are flagged; a path that only `project-guards.json` declares is flagged; a declared install passes and another install is refused; a push or merge that a guard must refuse is refused; `prepare` creates a worktree and runs the declared install; and the status, flow and record tools read a valid initiative under `.isswf/`.
  3. In the repository without isSWF, no guard refuses any of the same commands.
  4. Every message that these runs show is checked for text that is true only here. A message may name a file or tool of isSWF when it says that it belongs to isSWF, for example with `<factory-root>/` before it. It may not present it as a path or command of the project.
  5. The Python project also runs the usual `source .venv/bin/activate && <declared install>`, which stays refused (J005, V002-F11). Its refusal names the command that hides the directory and says to declare the program by its path, as the operations guide does; today it only says to run the command exactly as written.
  6. A message that fails this rule is corrected in this job, with the same meaning. A guard or tool that fails for another reason is corrected only if the change is small; otherwise the attempt reports it and the test does not hide it.
  7. Each of the three failures has a negative control: the test shows that its own check fails when a guard misses the weakened test, when a message names a path of this repository, and when a guard acts without isSWF.
  8. CI runs the test on Linux and Windows.
  9. `AGENTS.md` says that isSWF is a product for other repositories, and that a change to a tool, guard or message is tested in a project of another kind. `REVIEW.md` gets exactly one new line, in "What failure looks like here": an assumption of this repository's language, CI, paths or commands in a tool, guard or message is a blocking finding.
- Explicit exclusions: any other change to `REVIEW.md`, new guard rules, real Python or Java toolchains, network access, a published example project, model calls, and a rewrite of the guides.
- Acceptance criteria:
  1. The new test passes on Linux at the candidate and has a step in the Windows matrix. It starts no installer and reads no network: declared installs run a stand-in program from the fixture.
  2. Each negative control fails for its own reason and the output names the project and the message or guard.
  3. No refusal shown in a foreign project presents a path or command of this repository as one of the project. The tests that pin the corrected texts are updated.
  4. `AGENTS.md` and `REVIEW.md` hold the two rules, and `git diff` of `REVIEW.md` shows one added line and no other change.
  5. The test takes less than half of its time limit on this machine, and its spawn budget is recorded.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/fixture-repositories.mjs .`
  - `node tests/unrun-tests.mjs .`
  - `node tests/verification-covers.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/review-guidance.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: the negative controls above, and one RED/GREEN pair with `node tests/isswf-foreign-projects.mjs .` for the refusal of the activation line and any other corrected message.
  - isswf-writing: the two rules are short, in English, and an agent can apply them.
  - isswf-security: the attempt says which guards the test covers and which it does not.
- Methodology considered:
  - isswf-writing: selected: the job adds a rule to two instruction files and corrects messages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: selected: the acceptance needs evidence that the existing tests do not give
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the example projects give a cheap seam for each guard
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: the test decides whether the guards protect a project of another kind
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair or the negative controls. `.agents/roles/references/verification-principles.md`: what the test proves and what it does not. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the test and the corrected messages.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a fixture that still looks like this repository, for a check that passes when the guard does nothing, for a message that the test does not see, and for a difference between Linux and Windows that the test ignores. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the new test and its negative controls; the review reads the two rules. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f81c71a923f89fac6e5159746aeaf889231c8e73
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J005, integrated into `initiative/I0127`. It runs in parallel with J010 (Decisions 2026-12-23).
- Exclusive writable checkout or worktree: `i0127-j009-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J009/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j009-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
