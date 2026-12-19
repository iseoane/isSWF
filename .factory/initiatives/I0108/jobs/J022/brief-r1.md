# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J022, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J022 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j022` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J022-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: An initiative retrospective is analyzed by a researcher dispatched with the committed retrospective record, `isswf-misses ledger` and the J021 methodology report (`isswf-misses methodology`); the coordinator records adopt or reject with a reason per proposal; a session-close retrospective may stay coordinator-run with the reason stated; en/es docs; the dispatch guard accepts the retrospective record as the researcher's input as today.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found the coordinator analyzing its own work in retrospectives (the profile says there is no dedicated retrospective agent), so the gaps it caused were not found by the retrospective.
- Objective (plan): An initiative retrospective is analyzed by a researcher from the ledger and the usage report, and the coordinator only adopts or rejects its proposals
- Size: S, retrospective procedure and dispatch input.

## Scope and acceptance

- Included: `.agents/roles/retrospective.md` (who analyzes: a researcher for an initiative retrospective, coordinator-run allowed for a session close with the reason stated), `.agents/roles/references/retrospective.md` (`## Return` and `## Find useful changes`: the researcher's inputs and the coordinator's adopt/reject step), `.agents/skills/isswf-retrospective/SKILL.md` if its steps name who analyzes, `.factory/templates/retrospective.md` (a per-proposal coordinator decision, adopt or reject with reason, and the analyst identity), `.agents/roles/researcher.md` only if it must name the retrospective input, `.agents/skills/isswf-coordinator/references/review-dispatch.md` and `closing.md` where they say who runs it, the host guides (`.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`) only if they state the retrospective runs in the coordinator, `docs/en/operations.md` and `docs/es/operations.md`, and tests whose sentence lists change (`tests/coordinator-split.mjs`).
- Explicit exclusions: other I0108 jobs; no change to the dispatch guard code (`tools/isswf-dispatch-guard-core.mjs` already accepts a researcher with a committed retrospective record and checkpoint); no new agent or role; no change to persisted keys, record names or the `Operator decision` column; no change to grants or authority; running an actual retrospective is not part of this job.
- Acceptance criteria:
  1. The retrospective profile and procedure say an initiative retrospective is analyzed by an `isswf-researcher` dispatched with the committed retrospective record (path and checkpoint), the `isswf-misses ledger` output and the `isswf-misses methodology` output for the initiative; the researcher returns proposals, the coordinator does not write them.
  2. The template records, per proposal, the coordinator's decision `adopt` or `reject` with a reason, and who analyzed (researcher dispatch or coordinator with reason).
  3. A session-close retrospective may stay coordinator-run when the reason is stated in the record.
  4. The dispatch guard still accepts a researcher whose prompt names the retrospective record and a full checkpoint SHA (`node tests/isswf-dispatch-guard.mjs .` passes unchanged).
  5. en/es docs updated with the same meaning; no other guide still says the coordinator always runs the retrospective.
- Impact map (at base 4b8152069159b39bbcc7061c6e538ea39ab32f34):
  - Consumers of the change: the coordinator at initiative close (`.agents/skills/isswf-coordinator/references/closing.md:18-19`, `review-dispatch.md:9`), the retrospective skill and profile, the researcher profile, the retrospective template.
  - Existing guards and checks: the dispatch guard's retrospective input (`tools/isswf-dispatch-guard-core.mjs:12-18,143-150,276-278`) and its test (`tests/isswf-dispatch-guard.mjs:251-263`); the records push guard for `retrospectives/` (`tests/isswf-records-push-guard.mjs:167-182`); `tests/coordinator-split.mjs` sentence lists.
  - Reusable helpers and contracts: `isswf-misses ledger` and `isswf-misses methodology` (`docs/en/operations.md`, misses section); the dispatch guard paragraph on retrospective input (`docs/en/operations.md:85`).
  - Tests: `tests/isswf-dispatch-guard.mjs`, `tests/coordinator-split.mjs`, `tests/host-discovery.mjs`.
- Quality inventory:
  - Lint: no code change expected; oxlint unaffected.
  - Tests: the guard input is tested; the prose has sentence-list tests in `tests/coordinator-split.mjs`.
  - Build: no build step.
  - Dead code: none expected.
  - Duplicated logic: state the researcher's inputs once in the procedure and link to it from the profile and skill.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "retrospective researcher".
- Checks and expected evidence: `node tests/isswf-dispatch-guard.mjs .`, `node tests/coordinator-split.mjs .`, `node tests/host-discovery.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the change is agent instructions (profile, procedure, template) and en/es guides.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one procedure change in known files.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: trigger does not apply.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: not selected: a prose change with no code; the guard input it relies on is already tested.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/skills/isswf-writing/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4b8152069159b39bbcc7061c6e538ea39ab32f34
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J020, J021 (both integrated); base is the initiative tip after J021.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j022`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J022/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
