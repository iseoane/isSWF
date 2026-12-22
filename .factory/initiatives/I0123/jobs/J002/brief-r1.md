# Job brief

## Identity and authorization

- Job ID and brief revision: I0123 J002, r1
- Source issue or request: `.factory/initiatives/I0123/plan.md`, J002; proposal P2 of `.factory/retrospectives/2026-12-22-i0122-i0111.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of I0123.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0123-j002-a001` in its worktree only: no package installs or live model dispatches.
- Operation ownership: coordinator inline (an XS change of two instruction texts); the coordinator also owns Git remote operations. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0123-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the instructions tell the reviewer that every round, a delta round included, grades merge risk for the whole job.
- Why this work is needed: the merge risk gate reads only the last review. Several delta rounds graded only their delta, and the level and floors of the rest of the job were lost.
- Size: XS, one rule in one reference and the sentence that points to it.

## Scope and acceptance

- Impact map: read at the target base.
  - Rubric: `.agents/skills/isswf-pr/references/risk-assessment.md`, section "Merge risk": "in every round", "the risk it adds to merging the exact candidate" and the floor paragraph do not say what a delta round covers.
  - Guidance: `.agents/roles/references/review.md`, the paragraph "In every round, including a delta round, fill the record's `## Merge risk` section".
  - Consumers, to check for contradictions: `.agents/roles/reviewer.md`, `.factory/templates/review.md`, `docs/en/operations.md` and `docs/es/operations.md` (the merge risk gate paragraph).
  - Tests that read these texts: `tests/worker-methodology.mjs`, `tests/review-guidance.mjs`, `tests/host-portability.mjs`, `tests/isswf-record-templates.mjs`.
- Quality inventory:
  - Lint: not applicable: Markdown only.
  - Tests: the listed tests pin parts of the texts; none covers the scope of a delta round.
  - Build: none.
  - Dead code: none.
  - Duplicated logic: the rule lives in the rubric; `review.md` only names it.
- Included paths or behavior:
  1. The rubric says that each round grades the whole job from the brief's base to the candidate, uses the earlier rounds for the parts that did not change, and keeps an earlier mechanical floor while its cause remains.
  2. The matching sentence of `review.md` says that the grade covers the whole job and points to the rubric.
- Explicit exclusions: the gate code, the record check, how the tool computes the mechanical floors, and the weights.
- Acceptance criteria:
  1. Both texts state the rule of point 1 and 2.
  2. No other text of the reviewer role, the templates or the guides contradicts them.
  3. No code changes.
- Checks and expected evidence:
  - `node tests/worker-methodology.mjs .`
  - `node tests/review-guidance.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/isswf-record-templates.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The job tier on the final commit, outside this list.
- Selected methods and required evidence: isswf-writing: the text for an agent reader states the rule once, where the reviewer grades.
- Methodology considered:
  - isswf-writing: selected: the job changes agent instructions.
  - isswf-interview: not selected: the plan states the outcome and the operator accepted it (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the target texts.
  - planner: not selected: one XS job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: the cause is known.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: not selected: prose; a test that pins the wording would catch no behavior.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: one existing warning.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: none beyond the selected method.
- Required-resource consumption evidence: the attempt's entry for the worker profile and the selected method.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. No test covers the acceptance, because it is the meaning of two texts: the review judges it. Its task lists the exact `gate-tamper` token of each flagged path, if any.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c74d4f2320b3b700d1e432d4c13224a609dc4189
- Referenced input paths: `.factory/initiatives/I0123/plan.md`, `.factory/retrospectives/2026-12-22-i0122-i0111.md`, `.agents/skills/isswf-pr/references/risk-assessment.md`, `.agents/roles/references/review.md`, `.agents/roles/reviewer.md`, `.factory/templates/review.md`, `docs/en/operations.md`, `docs/es/operations.md`
- Grounding or prior evidence: the impact map, and finding F9 of the retrospective.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001, integrated into `initiative/I0123`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0123-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0123/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the coordinator's session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0123-j002-a001`, integrated into `initiative/I0123`.
- Finite cumulative actor/correction-call and cost limits: no worker call; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
