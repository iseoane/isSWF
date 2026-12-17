# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J019, r1 (flow selector, requested by the operator)
- Source issue or request: operator, 2026-12-17: "deberiamos intentar tener procesos NO semanticos para que se vea que flujo es el que aplica y cual no".
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator's go of 2026-12-17 ("adelante! y si puedes parelelizar hazlo!"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j019` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0104-J019-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: `node tools/isswf-flow.mjs --project <abs> --initiative <I> --job <J>` reads the plan, the brief, the records and Git, and prints one JSON object with the flow that applies (`light` or `full`), the facts that decided it, the current step and the exact next command. It writes nothing and calls no model. A reviewer dispatch for a `light` job is refused before acpx starts.
- Why this work is needed: 81 review records since I0095 report a brief without a review mode, and 3 of 52 briefs name one; J012 spent three review rounds where `review.md` allowed none.
- Objective (plan): One command says which flow applies to a job and what its next step is.
- Size: M.

## Scope and acceptance

- Included: new tools/isswf-flow.mjs and tools/isswf-flow-core.mjs, new tests/isswf-flow.mjs, the reviewer branch of tools/isswf-dispatch-guard-core.mjs and its test, new `.factory/flow.json`, the registration a new tool and test need (`.factory/verification.json`, tools/check-quality.mjs, tooling/quality/test-budgets.json, the package inventory), .agents/skills/isswf-coordinator/SKILL.md section 2, .agents/roles/references/review.md "Choose sufficient verification", en/es operations guide and reference.
- Explicit exclusions: other I0104 jobs; tools/isswf-review-prepare.mjs and the reviewer profile (J003); integration without a review record and the close command (J021); `REVIEW.md`.
- Acceptance criteria:
  1. The flow is a pure function of facts, in a core module without Node imports that Pi and Claude hosts can load. `light` needs all of: plan size XS or S; every path known and none sensitive; a brief section `## Acceptance coverage` that maps each acceptance criterion to an exact test command; no `Review: full` line in the brief. Anything else, and any fact that cannot be read, is `full`, with the reason.
  2. The paths are the candidate's changed paths outside `initiatives/` when the job branch exists, together with the paths the brief includes. Sensitive paths are the globs under "Always needs a person" in `REVIEW.md` and the `fullReviewPaths` of `<state>/flow.json`. This repository lists its guard, gate, grant, dispatch and integration code and `hooks/**` there. A project without that file uses the `REVIEW.md` globs, and without both every job is `full`.
  3. The coordinator can only tighten: `Review: full` in the brief selects `full`; no line or flag selects `light`.
  4. The steps are `brief`, `start`, `implement`, `review` (full) or `evidence` (light), `correct`, `stamp`, `publish-records`, `integrate`, `done` and `operator`; each names the command with real values, or the question for the operator. All missing items of the current step are listed together. A spent round budget gives `operator`.
  5. The dispatch guard refuses a reviewer dispatch when the flow is `light`, naming the facts and the light path. A fault while computing the flow does not refuse.
  6. The coordinator skill tells the coordinator to run the command at each step and drops the prose it replaces: the changed instruction files end with fewer words than at the base. State both counts.
  7. Tests call no model, cover each rule, each step and look-alike input (a sensitive path in other letter case, a rename out of a sensitive path, a coverage section without a command), and Windows path forms.
  8. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes (the coordinator runs it in WSL).
- Reading map: `tools/isswf-status.mjs` and `tools/isswf-plan-core.mjs` (`deriveJobState`, `nextJob`, `jobSize`), `tools/isswf-integrate.mjs` (`jobState`), `tools/isswf-dispatch-guard-core.mjs:214-320` (`PERSON_SECTION`, `briefNotes`, the glob matching to reuse, `checkCall`), `tools/isswf-integration-gate-core.mjs` (stamp lookup), `tools/isswf-record-check-core.mjs` (`aggregateVerdictOf`, the round rules).
- Checks and expected evidence: `node tests/isswf-flow.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/verification-covers.mjs .`, `node tests/verification-ci-coverage.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --stale`, oxlint and Knip; wall-clock time of each. One test at a time.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the change.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: the job changes a command contract or data shape.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a wrong `light` would skip a needed review.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal tool change; the I0103 J008 live suite covers the journey.
  - isswf-security: selected: the selector decides when no independent review runs.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Test coverage of the acceptance: the flow and guard tests cover criteria 1 to 5 and 7; criterion 6 is a word count plus review. Review type: combined, because the change decides when a review is skipped.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` from the primary checkout (Pi `openai-codex/gpt-6.2-sol` low), handoff from `isswf-review-prepare` with a dedicated `--out`; every real defect in one round; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief revision.
- Target codebase base (full Git SHA): f89cfa52eb386166aa8c4a2182938040be888516
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head.
