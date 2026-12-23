# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J016, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J016.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Files that J016 removes", in which the operator approves the list.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j016-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0127-J016-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the repository and the package hold no file, test or code path that only served finished historical work, and an installed project of any earlier version works as before.
- Why this work is needed: The operator asked to remove the historical files that nothing uses before the performance audit, so that the audit measures what stays. The coordinator listed the candidates and the operator approved them (plan Decisions of 2026-12-23, "Files that J016 removes").
- Size: M, removals in the tools, the package build, the tests and the guides, with their configuration rows
- Indicative time: about 50 minutes, a guide and not a limit. Source: J013 of this initiative, which changed tools, tests and configuration rows.

## Scope and acceptance

- Impact map: read at the target base.
  - Python prototype: `isswf/`, `tests/test_u1.py`, `examples/u1/authorization.json` and `examples/u2/`. No package, workflow or tool runs them. `examples/u1/proposal.json` stays, because other tests and `docs/issue-intake.md` use it. Mentions: the repository map of `AGENTS.md`, the line of `REVIEW.md` under "Skip unless the change targets them", and `isswf/**` in `.oxfmtrc.json`.
  - `tools/pi-jsonl-projection.mjs` (packaged, and no tool calls it) with `tests/j030-reverse-protocol.mjs`: `tooling/quality/knip.json`, the row `j030-reverse-protocol` of `.factory/verification.json` and the step of `.github/workflows/quality.yml` (about line 263).
  - `tooling/maintenance/archive-audit.mjs` with `tests/audit-archive.mjs`: `tools/check-quality.mjs` (about line 299), `tests/verification-ci-coverage.mjs` (about line 641) and `tooling/quality/test-budgets.json`. The index in `.audit/` stays; its README must not tell anyone to run the removed tool.
  - `tests/coordinator-split.mjs` and `tests/director-split.mjs` with `tests/fixtures/coordinator-presplit/` and `tests/fixtures/director-presplit/`: they prove that two finished splits of a skill lost no sentence. Two rows of `.factory/verification.json`, `tools/check-quality.mjs` (about line 302) and `tooling/quality/test-budgets.json`.
  - `tests/git-evidence.md`: a note about finished work next to `tests/git-evidence.mjs`, which stays.
  - `.factory/models.json`: this checkout's old route file. Mentions in `AGENTS.md`, `.factory/project-setup.md:15` and `docs/en/architecture.md:56` with its mirror. `docs/host-portability.md:9` and the two host guides speak of the file in a user's project, which may still exist, so they stay true. The tests that name it (`tests/release-package.mjs`, `tests/platform-package.mjs`) read it from an old release, not from this tree.
  - Traces of the old Pi launcher: `locatePiRun` and the branch `launchTrace` (about line 749) of `tools/isswf-run-usage-core.mjs`, their callers in the pane, `docs/en/status-and-usage.md:33` with its mirror, and the cases of `tests/run-usage.mjs` that write `pi-runs`. A record with `Run: pi session=<id>` still parses. Its usage then reads as not found, with a reason that says why, and never as an error. The `dispatch id` route and pi-acp sessions stay. `gitCommonDir` stays, because `tools/isswf-runs-view-core.mjs` uses it, and the size limit `LAUNCH_TRACE_BYTES` stays, under a name and comment that fit, if another trace still passes through the read at about line 632.
  - Copy of the old methodology in each release: `legacyMethodologySha`, `historicalMethodProfiles` and what uses them in `tools/build-release.mjs`. The coordinator checked who reads it: only an assertion of `tests/release-package.mjs` (about line 243). `methodologySha` is already the release revision, so a launcher of an earlier version accepts a receipt without the old entry. The directory `.isswf-sources/<revision>/package.json` of a Bun release stays, so `.isswf-sources` in `tools/factory-package.mjs:203` and `package.json` must keep working for a Node release that has no such directory. `tools/release-source.mjs` keeps accepting the receipts of earlier releases, which hold the old entry.
  - The refusal of `tools/isswf-records-push-guard-core.mjs` for a project without the grant (constant `PR_PATH`, about line 14) offers a pull request for a records-only change. J015 removed that promise from the guides, because no tool has that path.
  - `.factory/verification.json` holds in `derivedFrom` the hashes of its source files, such as `quality.yml`; a commit that changes a source updates its hash in the same commit.
  - `docs/workflow-index.html:17` calls the published diagrams legacy; they are the current ones that the README links.
- Quality inventory:
  - Lint: oxlint and oxfmt on the changed files; Knip must report no unused export or file that the removal leaves behind.
  - Tests: a removed test goes only with the file it tests. Every other assertion stays. The cases of `run-usage` for `pi session` change to the new answer.
  - Build: the package changes, so the full check runs once on the final commit.
  - Dead code: remove what only the removed code used (helpers, constants, imports, fixtures, budget entries).
  - Duplicated logic: none expected.
- Included paths or behavior:
  1. The files and code paths of the impact map are removed, each with its test, configuration rows, budget entries and mentions in both languages. Nothing else is removed: another unused file that the worker finds is listed in the attempt and left in place.
  2. The line of `REVIEW.md` that names `isswf/` and `examples/` is removed, and no other line of that file changes. The operator approved that line.
  3. A release built with Node and one built with Bun work without the copy of the old methodology: they build, verify, install and run. The build no longer needs the old commit.
  4. A project pinned to an earlier release still runs with its own release, and the current tools still verify the receipt of an earlier release that holds the old entry.
  5. The usage reader answers for a `pi session` record with a clear reason, in the command line and in the pane.
  6. The records push guard, when the grant is missing, tells the user to ask the operator for the grant and does not offer a pull request for records. When a path is not a record, it still names the pull request. What the guard refuses and allows does not change.
  7. `docs/workflow-index.html` says what the diagrams are today.
  8. Both languages say the same. Statements that became false go to `tooling/quality/stale-statements.json`, and `CHANGELOG.md` has one entry under "Unreleased" for what a user of a release notices.
- Explicit exclusions: the warning about open work of the old executor in `tools/isswf.mjs`, the state migration, `.github/workflows/measure-check-quality.yml` and `pages.yml`, the diagrams, `.audit/archive.json`, the records of initiatives and retrospectives, `.agents/roles/references/feature-delivery.md`, the release procedure, every line of `REVIEW.md` but one, performance, and any other refactor.
- Acceptance criteria:
  1. No tracked file outside the records of past work, `CHANGELOG.md` and `tooling/quality/stale-statements.json` names a removed file, and every file named to stay is present and unchanged except where this brief says so.
  2. `node tools/check-quality.mjs` passes on the final commit, with the package tests that build, verify and install a release.
  3. A test shows that a new release holds no entry for the old commit, and that a receipt which holds one still verifies.
  4. A test shows the answer for a `pi session` record whose trace exists under `pi-runs`: not found, with its reason, and no exception.
  5. A test shows both refusal messages of the records push guard, and that the decisions of the guard are the same as before.
  6. The attempt lists each removed item with the search that shows that nothing else used it, and the count of files and lines removed.
- Checks and expected evidence: all exit 0.
  - `node tests/run-usage.mjs .`
  - `node tests/release-package.mjs .`
  - `node tests/release-source-batch.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - `node tools/check-quality.mjs`
- Selected methods and required evidence:
  - isswf-writing: the reader of each changed page and the sentence that was removed or corrected.
  - verification principles: for each removed test, what it protected and why that is no longer needed.
- Methodology considered:
  - isswf-writing: selected: the job changes user guides in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: selected: the job removes tests, so the evidence must show that no live behavior loses its check
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: not selected: the work removes code; the new assertions follow the existing tests
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review searches for users of each removed item that the attempt missed, builds its judgment on an installed project of an earlier version, checks that no live test or rule lost its cover, and compares both languages. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the package tests, `run-usage`, the guard tests and the full check cover the behavior; that nothing live lost its cover needs the review. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): dd92603880cacd798409b08c0df8c2ffae1ef726
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J015, whose guides this job edits again.
- Exclusive writable checkout or worktree: `i0127-j016-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J016/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j016-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
