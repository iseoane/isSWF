# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J006, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J006 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j006` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J006-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf dispatch` refuses a worker dispatch whose brief states size L unless the initiative plan's `## Decisions` records the operator's decision to keep that job whole; with the decision it passes; S and M jobs are unaffected; the refusal is a named condition on Claude and Pi, Linux and Windows; the coordinator skill and planning reference name the recorded form; focused tests.
- Why this work is needed: the planning reference and the coordinator skill say "do not dispatch an L job without" an operator keep-whole decision recorded in the plan (`.agents/skills/isswf-coordinator/SKILL.md` line 117, `.agents/roles/references/planning.md` line 37), but nothing checks it; the workflow review (plan Decisions, 2026-12-18) asked for a guard.
- Objective (plan): The dispatch guard refuses a job sized L unless the plan's `## Decisions` records the operator's decision to keep it whole
- Size: S, one dispatch guard condition.

## Scope and acceptance

- Included: `tools/isswf-dispatch-guard-core.mjs` (`checkPlan` or a new check called from `checkCall` on the job path, reading the brief's `Size` line with `SIZE_LINE`/`jobSize` from `tools/isswf-plan-core.mjs` and the plan's `## Decisions`), `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs` if the launcher path needs a case, `.agents/skills/isswf-coordinator/SKILL.md` (the sentence "Keep a job whole only on an explicit operator decision, recorded in the plan; do not dispatch an L job without it."), `.agents/roles/references/planning.md` (the keep-whole sentence), `docs/en/operations.md` and `docs/es/operations.md` (Dispatch guard section), `tests/coordinator-split.mjs` if its sentence lists change, `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs; reviewer, researcher and planner dispatches are not checked (only `isswf-worker`); no change to sizing rules, to the M-close-to-L judgment (stays semantic), to the selection-file rules or to `guardDispatch`; no change to persisted keys or record names.
- Acceptance criteria:
  1. A worker dispatch whose brief's `Size` line reads L is refused with a named condition that names the job and says the plan's `## Decisions` records no keep-whole decision for it.
  2. The decision is an entry of the plan's `## Decisions` section (`- YYYY-MM-DD: ...`) that names the job ID as a whole word and contains the words `keep whole` or `kept whole` (any case); with such an entry the dispatch passes; an entry naming another job, or a `keep whole` outside `## Decisions`, does not count.
  3. XS, S, M and a brief with no readable size are unaffected (today's behavior); a non-worker role is unaffected.
  4. Both hosts' launch paths (`isswf dispatch --agent claude` and `--agent pi`) run the check before the child starts; focused tests cover the refusal, the passing case and the negative controls, without model calls.
  5. The coordinator skill and the planning reference name the recorded form; en/es docs list the new refusal with the same meaning.
- Impact map (at base e90cc4f25b62891c2be3bac8697d55ac0ace8282):
  - Consumers of the change: `tools/isswf-dispatch-core.mjs` (calls `validateDispatch` before acpx at about line 864; its own `briefSize` at about line 780 sets the worker timeout); every worker dispatch.
  - Existing guards and checks: `checkPlan` (`tools/isswf-dispatch-guard-core.mjs` about line 193), `checkBrief` (about 217), `checkCall` (about 309), `CONDITION_NAMES` (line 27); the `## Decisions` section reader in `tools/isswf-brief-methodology-core.mjs` (about line 44) and `tools/isswf-misses-core.mjs` (about line 253).
  - Reusable helpers and contracts: `SIZE_LINE` and `jobSize` (`tools/isswf-plan-core.mjs` lines 94 and 101), `BRIEF_PATH` (guard line 19), the `io` contract above `validateDispatch`.
  - Tests: `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs`, `tests/coordinator-split.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the guard has focused tests per condition; missing: L size without a keep-whole decision (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse `SIZE_LINE`/`jobSize`; if a third `## Decisions` reader is needed, share one helper instead of copying the regular expression again.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `docs/en/operations.md` Dispatch guard section; Engram project `isswf`, search "dispatch guard conditions".
- Checks and expected evidence: `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch.mjs .`, `node tests/coordinator-split.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change names the recorded form in two existing sentences and lists one refusal.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one guard condition with its known callers.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the refusal needs negative controls (another job's entry, text outside Decisions, S and M sizes, non-worker roles).
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the refusal has a cheap local failing test through the guard's `io` stub first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the check enforces a planning rule, not a trust boundary; it adds no authority.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e90cc4f25b62891c2be3bac8697d55ac0ace8282
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J005.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j006`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J006/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
