# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J003, r3 (split after V001: the replay and the brief-named checks move to J022)
- Source issue or request: `.factory/retrospectives/2026-12-15-i0103-partial.md`, proposals accepted by the operator 2026-12-15 ("Todas"); operator "Prepara ya" of 2026-12-15.
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"); the reviewer default and effort, 2026-12-17; the split, 2026-12-17 ("Dejalo ya dividido"); recorded in the I0104 plan Decisions. Paused by the operator: do not dispatch before the operator resumes.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j003` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0104-J003-r3
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: the reviewer reports every real defect in one round by default, at effort `low`, and a failed review without its list of swept defect classes is refused by the record check.
- Why this work is needed: findings arrived one round at a time (J012 and J013 needed three and four rounds), and the coordinator had to ask for a full sweep in each task by hand.
- Objective (plan): The reviewer reports every real defect in one round by default.
- Size: S.

## Scope and acceptance

- Included: .agents/roles/reviewer.md, .agents/roles/references/review-convergence.md, .factory/templates/review.md, tools/isswf-record-check-core.mjs, tests/isswf-record-check.mjs, `.factory/dispatch-selection.json`, the record-check text of the en/es operations guides.
- Explicit exclusions: the replay and the brief-named checks (J022): tools/isswf-review-prepare.mjs, tools/isswf-review-checks-core.mjs, tests/isswf-review-prepare.mjs, tooling/quality/test-budgets.json and their guide text return to the target base on this branch; other I0104 jobs.
- Acceptance criteria:
  1. The reviewer reports every real defect in one round by default: the rule stands in the reviewer profile in one short paragraph, moved from `review-convergence.md`, not copied. "Real" means an input that this project's tools, files or Git history can produce.
  2. The review template has the field `Defect classes swept:`, one entry per finding class with the sibling cases checked.
  3. The record check refuses a new review record when the Standards, Spec or aggregate verdict is `fail` and that field is missing, empty, `None.`, template text, or has an empty or template entry beside a real one. It reads the field only at its template place: not indented as an example, not inside a fenced block (V001 F6). Records present at the base are not affected.
  4. The `isswf-reviewer` entries of `.factory/dispatch-selection.json` have effort `low`, in a commit of its own (229bc1b27df360c066ac98d6de42e57d0e7b4926).
  5. The diff against the target base holds no replay or brief-named check code.
  6. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; the coordinator runs the job tier in WSL before the review.
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, `node tests/verification-covers.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --stale`, oxlint and Knip; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: not selected: one check rule and one template field.
  - execution principles: not selected: no replay in this job (V001 F7 goes to J022).
  - verification principles: selected: the refusal needs look-alike input.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: not selected: no command runs.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` from the primary checkout (Pi `openai-codex/gpt-6.2-sol` low), handoff from `isswf-review-prepare` with a dedicated `--out`; every real defect in one round; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 2; V001 (fail, candidate 7e9bb4ee37be). V001 F6 is corrected here; F1 to F5 and F7 to F9 leave with the moved code.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): f89cfa52eb386166aa8c4a2182938040be888516
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/retrospectives/2026-12-15-i0103-partial.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. J022 follows this job.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
