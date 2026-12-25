# Job brief

## Identity and authorization

- Job ID and brief revision: I0130 J001, r1
- Source issue or request: `.factory/initiatives/I0130/plan.md`, J001, and issue #113.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0130-j001-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator implements this small job itself and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the rule, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0130-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the first check of a new record finds what the later guards refuse.
- Why this work is needed: `isswf-record-check` without `--base` gives `ok` to a new review with an invalid `Finding resolutions` line. The commit guard and the check with `--base` refuse it later, when the record can already be in a commit (issue #113).
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `tools/isswf-record-check.mjs`: `baseAt` reads the base, `checkFile` sets `newRecord` from it, and `checkRecords` gives no base when the caller names none.
  - `tools/isswf-record-check-core.mjs`: `checkRecord` applies the rules for new records only when `newRecord` is true.
  - `tools/isswf-record-new.mjs`: `createRecord` checks its rendered template without a base.
  - Other callers of `checkRecords` and `checkRecord` are listed in the attempt, each with what changes for it.
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-new-create.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior:
  - Without `--base`, the command compares with `HEAD`. The result has `base`, the commit it used.
  - With no commit to compare with, as in a repository without commits, the result has `base: null` and `notChecked`, the rules that need a base.
  - `isswf-record-new create` returns `notChecked` with the rules that an empty record cannot pass.
- Explicit exclusions: the rules do not change, and a call with `--base` gives the same answer as today. A wrong record that is already in `HEAD` still needs an older `--base`; the guide says so.

- Acceptance criteria:
  1. The two lines of issue #113 give `finding-resolution-invalid` without `--base` when the record is not in `HEAD`.
  2. A record that is in `HEAD` gives the same answer without `--base` as before.
  3. The output names the commit it compared with, or the rules it did not check.
  4. `isswf-record-new create` still writes its record and names the rules it did not apply.
  5. It works for a project of another kind, also when the project sits below the top of its repository, with a case in `tests/isswf-foreign-projects.mjs`.
  6. The guides in both languages and the changelog have it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-record-check.mjs .`
  - `node tests/isswf-record-new-create.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new file is needed.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the default base is set in one place for all callers.
- Selected methods and required evidence:
  - isswf-tdd: one failing test commit before the code, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the solution (Decisions 2026-12-25).
  - researcher: not selected: the cause was read and reproduced in the triage.
  - planner: not selected: one small job.
  - design principles: not selected: no module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: a defect, with negative cases for a record that is already in `HEAD`.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the existing fixtures make a cheap regression test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: two local Git reads are added.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 3. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for an old record that is refused now and for a caller that reads `ok` as before.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): dbd13da9d1b20ef610ef75c214a874d491cbfdee
- Referenced input paths: `.factory/initiatives/I0130/plan.md`
- Grounding or prior evidence: the reproduction of the triage of 2026-12-25 in a disposable clone.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0130-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0130-j001-a001`, integrated into `initiative/I0130`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 2 review rounds and 1 correction cycle in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
