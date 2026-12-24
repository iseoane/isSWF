# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J006, r1
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J006 and the proposal it resolves.
- Trusted authorization reference: the plan Decisions of 2026-12-24 that add J006 and start the initiative.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j006-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator edits, commits and integrates in its own session, because the change is one pattern, its test and two small leftovers of J005. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`, coordinator inline; isswf-tdd for the behavior, isswf-writing for the guide sentence.
- Coordinator-assigned ID; do not reuse it: I0129-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a run record names a job only when its task names that job's brief, so a run without a job appears without one.
- Why this work is needed: the researcher of the I0128 retrospective was recorded as I0067 J002, because its task quoted a path of an old review record. A pane would show that run under a job it does not belong to, and J001 groups runs by job.
- Size: S.
- Indicative time: about 10 minutes, a guide and not a limit.

## Scope and acceptance

- Impact map: read at `9833712b`.
  - `tools/isswf-runs-core.mjs` (lines 7-13): its own pattern matches any path under `initiatives/<I>/jobs/<J>/`. `briefIdentity` is used only by `tools/isswf-dispatch-core.mjs` for `run.json`.
  - `tools/isswf-dispatch-guard-core.mjs` (line 20): `BRIEF_PATH`, exported, selects the brief that the guard checks before a dispatch.
  - `tests/isswf-runs.mjs` (lines 418-431): the cases of `briefIdentity`.
  - `docs/en/dispatch.md` and `docs/es/dispatch.md` (line 19): the sentence that says when `initiative` and `job` are present.
  - `tools/isswf-runs-view-core.mjs`: `runLine` already shows `-` for a run without a job.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: `tests/isswf-runs.mjs`, and `tests/isswf-dispatch.mjs` for the launch.
  - Build: not affected.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the second pattern goes away; the guard's pattern is the only one.
- Included paths or behavior:
  - `briefIdentity` uses the guard's `BRIEF_PATH`.
  - Two leftovers of review V001 of J005, F1 and F2: a case in `tests/check-test-budgets.mjs` for `--all`, and the lines in `CHANGELOG.md` for what users see of J005 and of this job.
- Explicit exclusions: which brief the guard selects, the records already written, the panes, and a label for retrospective or code-only runs.

- Acceptance criteria:
  1. A task that names only other job records, such as `V003.md` or `A001.md`, gives no initiative and no job.
  2. A task that names a brief gives the initiative and job of the brief that the dispatch guard checks, also when a record of another job comes before it, in `/` and `\` form and under `.isswf/` and `.factory/`.
  3. Both guides say that only the brief's path counts. The old statement is in `tooling/quality/stale-statements.json`, in both languages.
  4. A test fails when `--all` of `tools/check-test-budgets.mjs` stops measuring a script whose test and budget entry are unchanged.
  5. `CHANGELOG.md` says, under "Unreleased", what changes in the methodology report and in the label of a run.
- Checks and expected evidence: all exit 0.
  - `node tests/check-test-budgets.mjs .`
  - `node tests/isswf-runs.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-tdd: one failing test commit before the change of `briefIdentity`, with the observed failure. The `--all` case covers behavior that already works, so its evidence is a run against a copy with that behavior broken.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the operator accepted the proposal (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: not selected: no contract or data shape changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: the job corrects a defect.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the behavior has a cheap focused test.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: nothing is slow here.
  - isswf-observability: not selected: no instrumentation changes.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 and 2. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code and its comment.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

isSWF runs in other projects. The cases use invented identifiers and the `.isswf/` directory that new projects have, so they do not depend on this repository.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a dispatch whose label and checked brief can still differ.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 63df77cfc2576bb7238cc6c029baae4671a4071d
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J005, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j006-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. It also owns `.factory/initiatives/I0129/jobs/J006/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the implementation, which the coordinator does in its own session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j006-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
