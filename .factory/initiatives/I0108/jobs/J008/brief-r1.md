# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J008, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J008 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j008` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` with the per-call override Opus medium (size M, operator decision of 2026-12-18 in the plan Decisions) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J008-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: The dispatch guard checks itself what the coordinator now checks by hand before a dispatch: the initiative plan reads as `observed` (as `tools/isswf-status.mjs` would report it), the full SHAs the prompt names exist as commits, and the brief (or retrospective record) in the checkout is byte-identical to its version at the document-input checkpoint; each failure is refused with a named condition by `isswf dispatch` on Claude and Pi, Linux and Windows; the coordinator skill's manual-check paragraph is reduced accordingly; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found these three checks left to the coordinator's memory (`.agents/skills/isswf-coordinator/SKILL.md` "Make these checks yourself, because the guard does not"), with nothing that enforces them.
- Objective (plan): The dispatch guard checks itself what the coordinator checks by hand: initiative status `observed`, the named full SHAs exist, and the brief is unchanged since the document-input checkpoint
- Size: M, dispatch guard change on both hosts.

## Scope and acceptance

- Included: `tools/isswf-dispatch-guard-core.mjs` (`checkPlan`, `checkBrief`, `checkReferences`, `checkCall`; new conditions or extended existing ones), the `io` it receives from `tools/isswf-dispatch-core.mjs` if a new capability is needed (keep it on `io.git` and `io.read`/`io.readBytes`), `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs` if the launcher path needs a case, `.agents/skills/isswf-coordinator/SKILL.md` (`### Pre-dispatch refusal conditions`: the paragraph "Make these checks yourself" and its bullets reduced to what the guard still cannot check), `docs/en/operations.md` and `docs/es/operations.md` (Dispatch guard section), `tests/coordinator-split.mjs` if its sentence lists change, `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs; no change to grants, authority or the selection-file rules (conditions 2 and 6 keep their behavior); no change to `guardDispatch` (direct Agent dispatch stays retired); no change to persisted keys or record names; the plan reading reuses the plan parser and must not duplicate `tools/isswf-status.mjs` logic beyond what `observed` requires (parse, heading `# <ID>: <title>`, the job present).
- Acceptance criteria:
  1. A dispatch whose initiative plan would not read as `observed` (missing, unparsable, or a heading that is not `# <ID>: <non-empty title>`) is refused with a named condition; a plan that reads as `observed` with the job `in-progress` passes as today.
  2. A dispatch whose checkpoint or base SHA (full 40-hex) does not name an existing commit in the checkout's repository is refused with a named condition that says which SHA.
  3. A dispatch whose brief file in the checkout differs from its blob at the checkpoint (content, including line endings) is refused with a named condition; a retrospective record gets the same check.
  4. Both hosts' launch paths (`isswf dispatch --agent claude` and `--agent pi`) run these checks before the child starts; Windows path forms parse as today; focused tests cover each refusal and the passing case, without model calls.
  5. The coordinator skill no longer tells the coordinator to make these three checks by hand when the guard runs; the fallback when the guard is not loaded stays; en/es docs list the new refusals with the same meaning.
- Impact map (at base 7fd9d1923de24d0913c4ee2e829674c7c7b4b828):
  - Consumers of the change: `tools/isswf-dispatch-core.mjs` (calls `validateDispatch` before acpx), every worker, reviewer, researcher and planner dispatch; `tools/isswf-review-prepare.mjs` prints the reviewer dispatch whose prompt carries checkpoint and base.
  - Existing guards and checks: `checkReferences` (`tools/isswf-dispatch-guard-core.mjs:131-145`), `checkPlan` (`:172-190`, already refuses a non-parsing plan and a job not `in-progress`), `checkBrief` (`:193-215`, already checks `cat-file -e <checkpoint>:<brief>`), `retrospectiveOf` (`:150-159`), `checkCall` (`:275-299`); `status` in `tools/isswf-status.mjs:128-155` (what `observed` means).
  - Reusable helpers and contracts: `parsePlan` and `planErrorDetail` (`tools/isswf-plan-core.mjs`), `fullShaAfter` (`:22-25`), the `io` contract documented above `validateDispatch` (`:300-315`), `CONDITION_NAMES` (`:27`).
  - Tests: `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-review-prepare.mjs` (consumer of `fullShaAfter`), `tests/coordinator-split.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the guard has focused tests per condition; missing: plan heading, SHA existence and brief drift (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse `parsePlan`, `fullShaAfter` and `io.git`; no second plan parser or SHA parser.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `docs/en/operations.md` Dispatch guard section; Engram project `isswf`, search "dispatch guard conditions".
- Checks and expected evidence: `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/coordinator-split.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change lists new refusals in an existing section and trims one skill paragraph.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one guard module with its known callers.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: each refusal needs a negative test and the passing path must stay green on both hosts' launch paths.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each refusal has a cheap local failing test through the guard's `io` stub first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the guard is a trust boundary before a child starts; the checks must fail closed when Git cannot answer.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-security/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 7fd9d1923de24d0913c4ee2e829674c7c7b4b828
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J022.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j008`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J008/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: `opus` medium (size M), through the task's `Override: model=opus effort=medium` line.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
