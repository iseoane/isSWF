# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J003, r1
- Source issue or request: GitHub issue #84 (iseoane/isSWF), from agent-depot I0038; `.factory/initiatives/I0117/plan.md`, J003.
- Trusted authorization reference: the operator started I0117 on 2026-12-20 ("Adelante"), recorded in the I0117 plan Decisions; the operator chose the Read rule over copying templates into the handoff (Decisions, triage entry).
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j003-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout and its index predates the running engine, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: a Claude reviewer, researcher or planner launched through `isswf dispatch` can Read the factory's record templates (`<factory-root>/.factory/templates/`, for example `review.md` and `retrospective.md`) through one more Read allowlist rule limited to that directory. No other part of the factory root's `.factory/` becomes readable.
- Why this work is needed: issue #84 reports that in agent-depot I0038 the reviewer could not Read `.factory/templates/review.md` in 9 of 10 review records, and the retrospective researcher could not Read `.factory/templates/retrospective.md`. The children fell back to the labels in the prepared record. Today the only directory rule is the factory root's `.agents/**` (`tools/isswf-dispatch-core.mjs:268-274`).
- Size: S, one rule beside the `.agents` rule, its tests and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-dispatch-core.mjs`:
    - Beside `factoryAgentsRule` (around lines 268 to 274), one rule for the factory root's real `.factory/templates` directory, built with `claudeReadRule(..., { subtree: true })`, so a path that cannot be a rule refuses with `read-rule-path-refused` before any record directory exists, as today.
    - Add it in both places the `.agents` rule is added: the reviewer's `handoffReadOptions` allowlist (around line 344) and the researcher and planner `agentsReads` (around lines 1383 to 1387). Worker and Pi launches keep their argv.
    - Update the reviewer's handoff-read note (around line 1530) and the code comments that say no rule covers the rest of the root, so they name the templates directory.
  - Pi: confirm from the code whether a Pi read-only launch can already read `<factory-root>/.factory/templates/` (its `read` tool and the launch-scoped settings, around lines 576 to 650 and 759 to 771). If it can, the attempt states this with the evidence and no Pi code changes. If it cannot, name the gap in the attempt and in the docs; do not widen this job into a Pi permission change.
  - Docs:
    - `docs/en/operations.md` and `docs/es/operations.md`: the "Read-only and evidence" item (around line 323) names the templates rule wherever it names the `.agents/**` rule. It still states that no rule covers the root itself, the rest of `.factory/`, `tools/` or the root's parent.
    - `.agents/hosts/claude-code.md` (around line 55): the same in one clause.
- Explicit exclusions:
  - No copy of templates into the handoff.
  - No rule for the project's own state directory (`.factory/` or `.isswf/` of the target project), for `.factory/initiatives/` or any other path.
  - No change to the permission-policy entries, the bound evidence route or the worker launch.
- Acceptance criteria:
  1. `node tests/isswf-dispatch-read-rules.mjs .` shows that the reviewer allowlist holds the handoff files plus exactly two directory rules: the `.agents` directory and the `.factory/templates` directory, in the platform rule form (POSIX and Windows). It also shows that no rule covers the factory root, its `.factory/` directory or `tools/`. The existing "exactly one glob rule" assertion becomes two, naming each.
  2. `node tests/isswf-dispatch.mjs .` shows that a Claude researcher and planner launch carry both rules in their one `--allowed-tools` argument, and that Pi and worker launches keep their argv.
  3. Pi has the same access, with the evidence in the attempt, or the gap is named in the attempt and the docs.
  4. Both docs mirrors and the Claude host guide name the rule; `node tooling/quality/check-docs.mjs` passes.
  5. Focused tests pass at the candidate. `node tools/check-quality.mjs` runs. Per the operator's decision of 2026-12-20, load-driven timeouts in tests the job does not touch are reported, not fixed, and the initiative pull request CI decides.
- Impact map: at base 86bb8c2e3a0c7a6a9f3eeed22dec2a737e530d1a.
  - Consumers: every Claude reviewer, researcher and planner launch (`dispatch` in `tools/isswf-dispatch-core.mjs`), the run result note read by the coordinator.
  - Existing checks: `tests/isswf-dispatch-read-rules.mjs:20-140`, `tests/isswf-dispatch.mjs:2160-2170, 2460-2810, 2918-2945`.
  - Reusable: `claudeReadRule`, `factoryAgentsRule`.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step; one helper shared by the two directory rules.
- Checks and expected evidence:
  - `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-dispatch.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time and any load-driven timeout.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new assertions, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-dispatch-read-rules.mjs .\`` (and a second pair for `node tests/isswf-dispatch.mjs .` when its cases are separate), and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one clause per doc and language.
  - isswf-interview: not selected: the operator chose the Read rule (Decisions 2026-12-20).
  - researcher: not selected: the launch code is known.
  - planner: not selected: one rule in two places.
  - design principles: not selected: no data shape or contract changes; the rule reuses the existing helper.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tests must prove that the new rule is the only widening, not just that it exists.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the allowlist is a cheap local regression; write its failing assertions first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: selected: the change widens a read-only child's Read access, so the attempt states which files become readable and why nothing else does.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the negative assertions; `.agents/skills/isswf-security/SKILL.md` → the attempt's statement of what the rule opens.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security and verification principles.

## Independent review

- Required: yes. `tools/isswf-dispatch-core.mjs` is authority code, so the merge-risk floor puts Rollback cost at medium. A change to how a read grant is enforced also needs the operator's separate approval before integration (`REVIEW.md`, "Always needs a person").
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 86bb8c2e3a0c7a6a9f3eeed22dec2a737e530d1a
- Referenced input paths: `.factory/initiatives/I0117/plan.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-dispatch-core.mjs:243-350,576-650,751-771,1376-1390,1528-1532`, `tests/isswf-dispatch-read-rules.mjs:100-140`, `docs/en/operations.md:323`, `.agents/hosts/claude-code.md:55`, `REVIEW.md:14-26`, all read at the target base.
- Pending decisions: None for the work; the operator's separate integration approval is asked after the review.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J002 (completed).
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j003-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: the operator's separate approval of this grant-enforcement change, then the operator's start of I0117 and the gate-tamper pre-approval (plan Decisions 2026-12-20).
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
