# Job brief

## Identity and authorization

- Job ID and brief revision: I0113 J002, r1
- Source issue or request: `.factory/initiatives/I0113/plan.md`, J002; retrospective `.factory/retrospectives/2026-12-19-i0108.md`, finding F2 and proposal P-B.
- Trusted authorization reference: the operator started I0113 on 2026-12-19 in conversation ("Ok", then "No, empieza I0113"), recorded in the I0113 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0113-j002-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: merge into `initiative/I0113` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0113-J002-r1
- Memory and index: Engram project `isswf`. Codegraph available: yes. It indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`. No skill is selected.

## Objective

- Observable outcome:
  - Every review dispatch lists the merge-risk rubric among the methodology the reviewer must read, at a path the reviewer's launch can read.
  - A review record whose `## Merge risk` section leaves Impact, Verification, Rollback cost or Alignment ungraded is refused by `isswf-record-check`.
- Why this work is needed: about 10 frictions in 7 I0108 jobs say the reviewer could not read the rubric. At least 3 reviews (J046 V001, V002, V004) graded merge risk with an invented rubric. The observe-mode merge-risk data that I0111 J001 waits for depends on these grades.
- Objective (plan): Reviewers can read the merge risk rubric, and a review record's Merge risk section names its dimensions.
- Size: S, review bindings or handoff and a record check.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - The rubric is `.agents/skills/isswf-pr/references/risk-assessment.md`, section `## Merge risk` (line 32).
  - Reading route. Pick one and state why in the attempt record:
    - Preferred: add the rubric to `REVIEW_RESOURCES` in `tools/isswf-handoff.mjs` (line 28). The handoff then lists it in `envelope.resources` with its factory-root absolute path, and `reviewTask` in `tools/isswf-review-prepare.mjs` (line 297) prints it under "Selected methodology".
      - The Claude reviewer launch already grants Read of the factory's `.agents/` through `factoryAgentsRule` (`tools/isswf-dispatch-core.mjs`, around lines 230 to 233), so no permission widens.
      - Confirm the same for the Pi reviewer (`pi-profile-settings`, `createPiReadOnlyAgentDir`). If Pi cannot read it, say so and use a route that works on both hosts.
    - The plan also allows two other routes: a copy in the handoff directory, as `reviewGuide.copy` does for REVIEW.md (`tools/isswf-handoff.mjs` lines 320 to 346, Read-granted at `tools/isswf-dispatch-core.mjs` line 224); or the bound content allowlist (`reviewBindings` in `tools/git-evidence-bindings.mjs`, line 29).
    - Do not widen a reviewer's Read or content access beyond this one file.
  - `tools/isswf-record-check-core.mjs`: a new rule next to `mergeRiskViolations` (around line 340) for a new review.
    - It refuses a `## Merge risk` section in which any of the `Impact:`, `Verification:`, `Rollback cost:` or `Alignment:` bullets is missing, empty, a template placeholder or lacks a `low`, `medium` or `high` grade as its first word.
    - It keeps the existing exemptions: a prepared skeleton (`isUnfilledReview`), and records older than the template field, as the existing merge-risk rules decide.
    - Name it, for example, `merge-risk-dimension-unfilled`, and register it where the other rule codes are listed (line 640).
    - Add its fix line to the review template's rule notes (`.factory/templates/review.md`), keeping every existing label.
  - Tests:
    - One test fails when the rubric leaves the review resources (or the copy, or the allowlist, for the route you choose). Extend the existing handoff or review-prepare test.
    - Cases for the new record rule in `tests/isswf-record-check.mjs`: each of the four dimensions missing, placeholder or ungraded is refused; a filled section passes; a skeleton is not refused.
  - Docs:
    - If `docs/en/operations.md` or `docs/en/reference.md` lists the record-check rules or the reviewer resources, update it and its Spanish mirror.
    - If the record template changes, refresh any template hash that `tests/isswf-record-templates.mjs` or `.factory/verification.json` holds.
- Explicit exclusions:
  - No change to how merge risk is computed or gated (`tools/isswf-merge-risk-core.mjs`), nor to the observe or enforce mode.
  - No change to the rubric's content.
  - No change to `Error detection:` or `Overall level:` rules beyond keeping them passing.
- Acceptance criteria:
  1. A reviewer task produced by `isswf-review-prepare` names the rubric at a path that the reviewer launch on Claude can read. The attempt record states the Pi result and cites the code that grants the read.
  2. `node tools/isswf-record-check.mjs` refuses a new review whose `## Merge risk` section leaves any of the four dimensions ungraded, and accepts the I0113 J001 V001 record as it stands.
  3. A test fails when the rubric is removed from the chosen route.
  4. `node tools/check-quality.mjs` passes on Linux, with no model calls.
- Impact map: at base 03a7def95d7d4212242eff859fec873b25072f55.
  - Consumers of the change:
    - Every review dispatch, through `isswf-review-prepare prepare` and `tools/isswf-handoff.mjs`.
    - `isswf-review-prepare record` and the plan commit guard, which run the record check on review records.
    - `isswf-integrate`, which reads the merge risk from the last review (`tools/isswf-merge-risk-core.mjs`).
    - Existing review records: the rule must not refuse committed records older than the rule. Check how the existing merge-risk rules decide which records are "new".
  - Existing guards and checks:
    - `tests/isswf-record-check.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-handoff.mjs`, `tests/isswf-dispatch.mjs` (reviewer Read rules) and `tests/isswf-record-templates.mjs`.
    - The record check over this repository's records, run by `node tools/check-quality.mjs` or the plan commit guard.
  - Reusable helpers and contracts: `reviewLines`, `levelWord`, `lineValue` and `isUnfilledReview` in `tools/isswf-record-check-core.mjs`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no lint gap in the touched files.
  - Tests: the listed tests cover the touched functions. This job adds the cases above.
  - Build: no build step.
  - Dead code: Knip runs in CI. Keep new exports used.
  - Duplicated logic: reuse the merge-risk line helpers.
- Reading map: the paths of the impact map, the review template, the rubric, the retrospective F2 and P-B, and Engram project `isswf`.
- Checks and expected evidence:
  - `node tests/isswf-record-check.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/isswf-dispatch.mjs .` and `node tests/isswf-record-templates.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: at most one template note and a doc line.
  - isswf-interview: not selected: the proposal was accepted with clear outcomes.
  - researcher: not selected: the frictions are counted in the retrospective.
  - planner: not selected: two small, named changes.
  - design principles: not selected: the trigger does not apply.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the new rule and the resource test must fail on the real defect (a missing grade, a rubric dropped from the route) and pass on real records.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the record rule is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: not selected: the preferred route widens no access; any other route is limited to this one file above.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the handoff contract changes by one resource; its tests cover it.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes. `tools/git-evidence-bindings.mjs` and the review bindings are person-only paths if touched. The record check is a guard, so the mechanical floor is at least medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 03a7def95d7d4212242eff859fec873b25072f55
- Referenced input paths: `.factory/initiatives/I0113/plan.md` and `.factory/retrospectives/2026-12-19-i0108.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. J001 is integrated in the base.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0113-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker writes the attempt record at `.factory/initiatives/I0113/jobs/J002/A001.md` before it ends its turn.
