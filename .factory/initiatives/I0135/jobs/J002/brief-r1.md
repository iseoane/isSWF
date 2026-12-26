# Job brief

## Identity and authorization

- Job ID and brief revision: I0135 J002, r1
- Source issue or request: `.factory/initiatives/I0135/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-26, which start I0135 and accept its cases and up to 48 reviews.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0135-j002-a001` in its worktree; up to 48 review calls of the comparison, in local repositories outside the project.
- Operation ownership: coordinator inline, because the change is small and is text only; the coordinator also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0135-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a reviewer that follows the references finds more of the defects that the exam showed it misses, and raises no more false alarms.
- Why this work is needed: in I0133 the reviewer graded one defect as a suggestion in four of six runs, missed one in every run, and called a form handled without following it.
- Size: M.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `.agents/roles/references/review.md:47`: "Examine behavior and tests first", where the checks of a change belong. `:119`: "Findings and outcome", where severity is defined.
  - `.agents/roles/reviewer.md:53`: the rule about input variants, which the new checks extend and must not repeat.
  - `.agents/roles/references/review-convergence.md:32`: the origin of a finding and the sweep of its class.
  - Consumers of these texts: `tests/review-guidance.mjs`, `tests/worker-methodology.mjs`, `tests/worker-method-evidence.mjs`, `tests/host-portability.mjs` and `tests/stale-statements.mjs`; the three hosts load the same files.
  - `CHANGELOG.md`. The guides do not describe these rules.
- Included paths or behavior:
  - Four rules: how to grade an instruction, guide or message that the change leaves false; what a changed pattern, condition or parser no longer accepts; one traced input before a form is reported as handled; and a sequence of steps followed past its first failure.
  - Cuts of repeated text in the same files, so that they do not grow in total.
  - The comparison of [cases.md](../../cases.md): old and new references, Opus at medium effort, scored blind.
- Explicit exclusions: no change of model, effort, template field, tool or guard; no rule that names a case, file or language of this repository.
- Other projects: the rules hold for a project of any kind. No tool or guard changes, so `tests/isswf-foreign-projects.mjs` gains no case.

- Acceptance criteria:
  1. The four rules are in the references, each in one canonical place, and hold for a project of any kind.
  2. `reviewer.md`, `review.md`, `review-convergence.md` and the `isswf-review` skill do not grow in total bytes, and no requirement is lost in the cuts.
  3. The comparison runs as `cases.md` says, and the result gives detections, underrated defects, false alarms, tokens and time for both versions.
  4. The change is merged only if the new references find more defects over all the runs of the new cases and raise no more false alarms. Otherwise the job closes with the result and without the change.
- Checks and expected evidence: all exit 0.
  - `node tests/skill-rules.mjs .`
  - `node tests/review-guidance.mjs .`
  - `node tests/worker-methodology.mjs .`
  - `node tests/worker-method-evidence.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: no new test, because no behavior of code changes; the existing text tests cover links, anchors and pinned rules.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: each rule has one canonical place and the others link it.
- Selected methods and required evidence:
  - isswf-writing: agent instructions, with one canonical place for each rule; the attempt names where.
- Methodology considered:
  - isswf-writing: selected: references change.
  - isswf-interview: not selected: the operator accepted the cases and the measurement (Decisions 2026-12-26).
  - researcher: not selected: the reports of I0133 and the current texts are the evidence.
  - planner: not selected: one small job.
  - design principles: not selected: no data shape or module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: not selected: no defect and no evidence beyond the text checks and the review.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: not selected: text only, with no honest failing test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no access or permission changes.
  - isswf-performance: not selected: nothing to measure.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for the selected skill.

## Independent review

- Required: yes, semantic: the change is methodology text, which no test judges.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a requirement lost in the cuts, for a rule that turns minor findings into blocking ones, and for text that only fits this repository. The reviewer does not judge the exam scores of its own configuration as proof of quality.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4d4e0dec584906dad69db37ab0e3522c90fc587c
- Referenced input paths: `.factory/initiatives/I0135/plan.md`, `.factory/initiatives/I0135/cases.md`
- Grounding or prior evidence: `.factory/initiatives/I0133/results-opus-low.md` and `.factory/initiatives/I0133/results-opus-medium.md`, with their reports.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, completed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0135-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: the texts are committed before the comparison starts, and do not change while it runs.
- Delivery destination: `origin`, branch `i0135-j002-a001`, integrated into `initiative/I0135`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 48 review calls of the comparison, 3 review rounds of the job and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-26.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
