# Job brief

## Identity and authorization

- Job ID and brief revision: I0136 J001, r1
- Source issue or request: `.factory/initiatives/I0136/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-26, which start I0136.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0136-j001-a001` in its worktree.
- Operation ownership: coordinator inline, because the job is XS; the coordinator also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0136-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a worker that changes a check, guard, parser or classifier runs the inputs it must judge before the handoff, and a worker that writes steps follows them.
- Why this work is needed: 25 of the 52 blocking defects that first reviews found from I0108 to I0134 are of the first kind and 4 of the second, and the current rules reach few of them.
- Size: XS.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `.agents/roles/worker.md:44`: the rule about a stated boundary. `:46`: the rule about files that already exist. No other packaged text quotes either one.
  - `.agents/roles/references/review.md:54`: "What it no longer accepts" and `:56`: "Steps to the end", the reviewer's side of the same checks. They do not change.
  - Consumers of the text: `tests/worker-methodology.mjs:8`, `tests/worker-method-evidence.mjs:14`, `tests/host-portability.mjs:306` and `tests/documentation.mjs:81`. None pins the two rules.
  - `CHANGELOG.md`. The guides do not describe these rules.
- Included paths or behavior: step 5 of `.agents/roles/worker.md` and one entry in `CHANGELOG.md`.
- Explicit exclusions: no change of tool, guard, template, reviewer reference or guide; no rule that names a case, file or language of this repository.
- Other projects: the rules hold for a project of any kind. No tool or guard changes, so `tests/isswf-foreign-projects.mjs` gains no case.

- Acceptance criteria:
  1. One rule replaces lines 44 and 46. It asks for the inputs that real producers write, empty and unfilled forms included; the inputs that must be refused and look like accepted ones; and what the base accepted and refused. It asks for each input and its result in the report.
  2. That rule keeps what the two lines asked for: each stated boundary through the real consumer, with the expected result from the contract; and every existing file of the kind, with the count and each refusal.
  3. One rule asks to follow the steps that the change prints or writes, from the state in which a reader uses them, and past each failure. It gives no permission for an action that the assignment does not cover.
  4. A job that changes neither kind of thing gets no extra work.
- Checks and expected evidence: all exit 0.
  - `node tests/skill-rules.mjs .`
  - `node tests/worker-methodology.mjs .`
  - `node tests/worker-method-evidence.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/documentation.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: no new test, because no behavior of code changes; a test that pins the wording would restate it.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: one rule replaces two that overlap.
- Selected methods and required evidence:
  - isswf-writing: agent instructions; the attempt names which old text each part of the new rule keeps.
- Methodology considered:
  - isswf-writing: selected: the worker profile changes.
  - isswf-interview: not selected: the operator accepted the two rules (Decisions 2026-12-26).
  - researcher: not selected: the retrospective and the current text are the evidence.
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
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a requirement of the two old lines that is lost, for work that the rules add to jobs they do not concern, and for text that only fits this repository.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b9b425f2da226d85292cb00ea301b8c4599079fc
- Referenced input paths: `.factory/initiatives/I0136/plan.md`
- Grounding or prior evidence: `.factory/retrospectives/2026-12-26-first-reviews-i0108-i0134.md`, proposals 1 and 3.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0136-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one commit with the text, then the attempt record.
- Delivery destination: `origin`, branch `i0136-j001-a001`, integrated into `initiative/I0136`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-26.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
