# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J019, r2 (one computation, facts in a strict block; after V001)
- Source issue or request: operator, 2026-12-17: "deberiamos intentar tener procesos NO semanticos para que se vea que flujo es el que aplica y cual no".
- Trusted authorization reference: operator start of I0104, 2026-12-16 ("ok"), and the operator's go of 2026-12-17 ("adelante! y si puedes parelelizar hazlo!"), recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j019` in its worktree only; no package installs, no live model dispatches. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0104-J019-r2
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-handoff.

## Objective

- Observable outcome: `node tools/isswf-flow.mjs --project <abs> --initiative <I> --job <J>` reads the plan, the brief, the records and Git, and prints one JSON object with the flow that applies (`light` or `full`), the facts that decided it, the current step and the exact next command. It writes nothing and calls no model. A reviewer dispatch for a `light` job is refused before acpx starts.
- Why this work is needed: 81 review records since I0095 report a brief without a review mode, and 3 of 52 briefs name one; J012 spent three review rounds where `review.md` allowed none.
- Objective (plan): One command says which flow applies to a job and what its next step is.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-flow.mjs, tools/isswf-flow-core.mjs, tests/isswf-flow.mjs, tools/isswf-dispatch.mjs and its test, tools/isswf-dispatch-guard-core.mjs and its test (return both to the base), `.factory/templates/job-brief.md` (the new optional block), `.factory/flow.json`, the registrations, .agents/skills/isswf-coordinator/SKILL.md section 2, .agents/roles/references/review.md "Choose sufficient verification", en/es operations, reference and architecture guides.
- Explicit exclusions: other I0104 jobs; tools/isswf-review-prepare.mjs and the reviewer profile (J003); integration without a review record and the close command (J021); `REVIEW.md`.
- Acceptance criteria:
  1. The facts that allow `light` come from one fenced `json` block under a `## Flow` heading of the brief: `{ "review": "light", "paths": [exact repository-relative files], "coverage": [{ "criterion": 1, "command": "node tests/<file>.mjs ." }] }`. The tool reads no other prose to allow `light`. A missing or second block, a parse error, an unknown or duplicate key, a glob, a directory, a duplicate or missing criterion number, or a command whose test file does not exist gives `full`, with the reason. `"review": "full"`, and an `## Independent review` section that says `Required: yes`, give `full`.
  2. `light` also needs: plan size XS or S; every changed path of the job branch listed in `paths`; no path sensitive. Changed paths come from `git diff --raw -z --no-renames --ignore-submodules=none` between the brief's target base and the branch head, without `<state>/initiatives/`; a gitlink or symlink gives `full`.
  3. Sensitive globs are the union of `REVIEW.md` "Always needs a person" and `<state>/flow.json` at the working tree, the brief's target base, the integration target and the branch head, plus those two files. A missing file is an empty list; a read or parse failure gives `full`. The brief is read from the commit that holds it, and an uncommitted change to it gives `full`.
  4. One computation: `isswf dispatch` calls the same function as the command before it starts acpx, and refuses a reviewer for a `light` job with the facts. The guard core returns to its base text. A failure to compute gives `full`, so the review goes on.
  5. The step comes from recorded facts: the `Review round` of the attempts, the candidate coverage that `isswf-integrate` already computes, the aggregate verdicts, and the review rounds and corrections of the brief's budget line. An adverse review on a `light` job makes it `full`. Records on the base and on the branch both count, compared by content. Unfilled arguments are listed in `unfilled`, and `command` is an argument array, not shell text.
  6. A test passes each generated argument array to the consumer's own argument parser or runs it in a disposable fixture: plan-edit, worktree, review-prepare, record-new, verify and integrate. The review command carries the selected host and a dedicated `--out`.
  7. `light` evidence needs, for each coverage command, a passing result at the exact code candidate in the attempt, and a `Negative control:` line with text. After it, the step reports that integration without a review needs J021 and offers the full path; it prints no integrate command for a `light` job.
  8. The per-job-pr integration text of the coordinator skill stays. The changed instruction files still end with fewer words than at the base.
  9. `.factory/flow.json` selects the flow test in `verification.json`, and that row covers only the files the flow tools import.
  10. Tests call no model and fail for the V001 findings F1 to F7 before the correction, each with its observed assertion. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; the coordinator runs the job tier in WSL.
- Reading map: V001 (`.factory/initiatives/I0104/jobs/J019/V001.md`) first; `tools/isswf-integrate.mjs` (coverage, its argument parser), `tools/isswf-handoff-coverage-core.mjs`, `tools/isswf-dispatch.mjs` (validation before acpx), `tools/isswf-review-prepare.mjs` (`parseArgs`), `tools/isswf-record-check-core.mjs`.
- Checks and expected evidence: `node tests/isswf-flow.mjs .`, the dispatch test that covers `tools/isswf-dispatch.mjs`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/verification-covers.mjs .`, `node tests/verification-ci-coverage.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --stale`, oxlint and Knip; wall-clock time of each. One test at a time.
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
- Review round in this job, and prior review IDs: round 2; V001 (fail, candidate 01d09aaaf9b2900644dc94cd01a1594e1014d2b5).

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
