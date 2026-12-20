# Job brief

## Identity and authorization

- Job ID and brief revision: I0116 J001, r1
- Source issue or request: `.factory/initiatives/I0116/plan.md`, J001; I0114 J002 V001 records `Overall level: medium` while its own grades compute 2.31 (high).
- Trusted authorization reference: the operator started I0116 on 2026-12-20 in conversation, recorded in the I0116 plan Decisions, including J001's merge into main.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0116-j001-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, a pull request to `main`, CI, and the merge after a passing review and green CI.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0116-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout and its index predates the running engine, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: `isswf-record-check` refuses a new review record whose `Overall level:` is below the level that the rubric computes from the record's own dimension grades. A level at or above it passes. Records written before the rule stay valid.
- Why this work is needed: the rubric (`.agents/skills/isswf-pr/references/risk-assessment.md`, `## Merge risk`) says the computed level is a floor and is never lowered. I0114 J002 V001 lowered it (mean 2.31, recorded medium), and no check caught it. The condition can be computed from the record alone, so AGENTS.md asks for a check instead of stronger prose.
- Size: S, one record-check rule, its tests, template note and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-record-check-core.mjs`: add a rule for new reviews, called from `checkRecord` next to `mergeRiskFloorViolations` (around line 1109). Suggested code `merge-risk-below-computed`, registered in the rule list near lines 1043 and 1044.
    - Skip a prepared skeleton (`isUnfilledReview`). Also skip a record whose `Overall level:` or any of `Impact:`, `Verification:`, `Rollback cost:` and `Alignment:` has no `low`, `medium` or `high` word. `merge-risk-level-unfilled` and `merge-risk-dimension-unfilled` already refuse those, so they are not reported twice.
    - `Error detection:` is part of the mean when it grades `low`, `medium` or `high`. It is left out when it is `N/A`, missing or ungraded.
    - Weights: Impact 2, Verification 2, Rollback cost 1.5, Alignment 1, Error detection 1. low=1, medium=2, high=3. The mean is the sum of weight times grade over the sum of weights.
    - Mapping: mean below 1.5 is low, below 2.25 is medium, otherwise high. Use integer arithmetic so the boundaries are exact. For example, double the weights to 4, 4, 3, 2 and 2, then compare 4 × sum with 6 × weights and with 9 × weights.
    - Refuse when the recorded level ranks below the computed one. The message names the computed mean, the computed level and the recorded one. A higher recorded level passes.
    - Cutoff: the rule holds only a review whose `Review timestamp:` parses as a date-time at or after `2026-12-20T13:45:00Z`. A missing or unparseable timestamp is left to the timestamp rule. Reuse the existing timestamp parser (`TIMESTAMP`, around line 839). Explain the cutoff in a short code comment (records written before the rule keep their wording).
    - Reuse `reviewLines`, `levelWord`, `lineValue`, `levelRank` and `MERGE_RISK_LEVELS`.
  - `.factory/templates/review.md`: one rule-note line for the new code in the header notes (lines 12 to 14), keeping every existing label. If a template hash is pinned in `tests/isswf-record-templates.mjs` or `.factory/verification.json`, refresh it.
  - `tests/isswf-record-check.mjs`:
    - Refused cases: I0114 J002 V001's grades (medium, high, medium, medium, N/A) with `medium` and a timestamp after the cutoff.
    - Passing cases:
      - Exact boundaries: a mean of exactly 1.5 is medium and exactly 2.25 is high.
      - A raised level.
      - A graded Error detection that changes the result.
      - The same lowered record with a timestamp before the cutoff.
      - A skeleton.
      - A record with an ungraded dimension, which reports only the existing code.
  - `tests/isswf-record-templates.mjs`: register the rule where the other merge-risk rules are listed (lines 56 to 61 and 140 to 144).
  - `docs/en/operations.md` line 40, where the merge-risk rules of a new review are listed, and its mirror `docs/es/operations.md` line 40: one sentence for the new rule and its cutoff.
- Explicit exclusions:
  - No change to the rubric, to `tools/isswf-merge-risk-core.mjs`, to the gate mode or to `isswf-integrate`.
  - No change to `isswf-review-prepare` (an early `belowFloor`-style report is out of scope).
  - Do not edit any I0114 record or any other committed review record.
- Acceptance criteria:
  1. `node tests/isswf-record-check.mjs .` covers the refused and passing cases above, and its new refusal cases fail before the rule exists (RED) and pass after it (GREEN).
  2. Every review record committed in this repository, including `.factory/initiatives/I0114/jobs/J002/V001.md`, still passes the record check. Show `node tools/isswf-record-check.mjs` run over the repository records, or the quality check that runs it.
  3. The template note and both docs mirrors name the rule; `node tooling/quality/check-docs.mjs` passes.
  4. `node tools/check-quality.mjs` passes on Linux, with no model calls. The pure function is platform-neutral; Windows runs it in CI.
- Impact map: at base aded4f734643ee8d22f403aab6ac8676d87b7edf.
  - Consumers of the change:
    - `checkRecord` (`tools/isswf-record-check-core.mjs:1079`), which `tools/isswf-record-check.mjs`, `tools/isswf-record-new.mjs`, `tools/isswf-plan-commit-guard-core.mjs` and `tools/isswf-record-guard-core.mjs` call.
    - `isswf-review-prepare` re-checks a job's existing records against the brief's target base (`tools/isswf-review-prepare.mjs:572-574`). An I0114 record written before the rule would be held without the cutoff.
    - The Claude hooks module and Pi load the core, so it keeps no Node imports.
  - Existing guards and checks: `tests/isswf-record-check.mjs` (floor rule cases around line 884), `tests/isswf-record-templates.mjs`, and the record check over the repository's records in `node tools/check-quality.mjs`.
  - Reusable helpers and contracts: `reviewLines` (436), `levelWord` and `lineValue` (495 to 502), `levelRank` and `FLOOR_LABEL` from `tools/isswf-risk-floor-core.mjs`, `TIMESTAMP` (839), `withRuleHints` (1055).
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the listed tests cover the touched functions. This job adds the cases above.
  - Build: no build step.
  - Dead code: Knip runs in CI. Keep new exports used.
  - Duplicated logic: reuse the merge-risk line helpers rather than a second parser.
- Checks and expected evidence:
  - `node tests/isswf-record-check.mjs .` and `node tests/isswf-record-templates.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new refusal cases, then the GREEN commit with the rule, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-record-check.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one template note and one doc sentence per language.
  - isswf-interview: not selected: the rubric already states the rule and the operator decided the change (Decisions 2026-12-20).
  - researcher: not selected: the defect and the code are known.
  - planner: not selected: one rule in one module.
  - design principles: not selected: the trigger does not apply; no data shape or contract changes.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the new cases must fail on the real defect (I0114 J002 V001's grades) and every committed record must still pass.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the rule is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or access changes.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the RED cases built from the real record, and the repository-wide record check.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd and verification principles.

## Independent review

- Required: yes. The record check is a guard, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): aded4f734643ee8d22f403aab6ac8676d87b7edf
- Referenced input paths: `.factory/initiatives/I0116/plan.md`, `.agents/skills/isswf-pr/references/risk-assessment.md`, `.factory/initiatives/I0114/jobs/J002/V001.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0116/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-record-check-core.mjs:488-591` and `1079-1138`, `tools/isswf-review-prepare.mjs:572-574`, all read at the target base.
- Pending decisions: None. The cutoff is the coordinator's decision of 2026-12-20 in the plan.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0116-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0116/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium (selection file).
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), base `main`, branch `i0116-j001-a001`; no direct push to `main` of code.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator pushes, opens the PR and waits for CI.
- Concrete wait: none.
- Integration decision: covered by the operator's start; merge with `isswf-integrate` after a passing review and green CI on the exact head. A `gate-tamper-flagged` refusal goes to the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
