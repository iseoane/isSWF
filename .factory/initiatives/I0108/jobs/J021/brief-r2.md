# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J021, r2
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J021 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j021r2` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J021-r2
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: A command over a range of initiatives prints, per resource of the coordinator trigger table, how often briefs selected or declined it, the most repeated decline reasons, and the observed and self-reported consumption counts from attempt records; the retrospective procedure requires its output in the retrospective report; en/es docs; focused tests on fixture records.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found the interview never selected and the planner never used, and the only evidence was a manual grep; a retrospective cannot see which resources are declined by rote or read only by self-report.
- Objective (plan): A methodology usage report shows, per trigger-table resource, how often it was selected or declined, the repeated decline reasons, and observed versus self-reported consumption
- Size: S, read-only report over briefs and records.

## Scope and acceptance

- Included: a read-only subcommand next to `ledger` in `tools/isswf-misses.mjs` (for example `methodology --project <abs> [--initiative <ID>]...`; the worker may choose another name if it states why), a pure core module or an addition to `tools/isswf-ledger-core.mjs`, reuse of `triggerResources` and the entry parsing of `briefMethodologyProblems` (`tools/isswf-brief-methodology-core.mjs`), `.agents/roles/references/retrospective.md` and `.factory/templates/retrospective.md` (the report output is required in the retrospective record), `docs/en/operations.md` and `docs/es/operations.md`, focused tests (`tests/isswf-ledger.mjs` or `tests/isswf-misses.mjs`), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs (J022 dispatches the researcher with this report; not here); the command writes nothing; no change to the brief or attempt record formats, persisted keys or record names; no change to grants or authority; whether a decline reason is good is the retrospective's judgment, the tool only counts.
- Acceptance criteria:
  1. The command reads the latest brief of every job of the named initiatives (all initiatives when none is named) and prints, per resource of the trigger table at the checkout's coordinator skill, `selected` and `declined` counts, and a resource a brief omits counted apart (for example `absent`).
  2. Decline reasons are grouped after normalizing whitespace and case, and the most repeated ones are listed per resource with their counts (bounded list).
  3. From the attempt records' `Required-resource consumption` field, each resource is counted as observed (host trace) or self-reported, and as consumed or missing; an entry the parser cannot classify is counted as unclassified, not guessed.
  4. The retrospective procedure and template require the command's output (or its stated absence) in the retrospective record.
  5. A project without a state directory is refused with `state-not-found` as `ledger` does; CRLF records parse the same; en/es docs describe the output fields.
- Impact map (at base a865630f4747ec1110f6f77e7ee140f330e180bb):
  - Consumers of the change: `tools/isswf-misses.mjs` (`parseArgs` `:15-40`, `run` `:94-116`, `stateReader` `:89`), the retrospective procedure (`.agents/roles/references/retrospective.md`, `## Find useful changes`), the retrospective template (`.factory/templates/retrospective.md`).
  - Existing guards and checks: `triggerResources` and `briefMethodologyProblems` (`tools/isswf-brief-methodology-core.mjs:12-33`), the J002 interview-decline rule in the plan commit guard (`tools/isswf-plan-commit-guard-core.mjs` `briefViolations`).
  - Reusable helpers and contracts: `buildLedger` and its readers (`tools/isswf-ledger-core.mjs:115`), the `Required-resource consumption` field contract (`.factory/templates/attempt.md:19`), J009's observed-read report (`tools/isswf-run-usage-core.mjs` `compareBrief`) for what "observed" means.
  - Tests: `tests/isswf-ledger.mjs`, `tests/isswf-misses.mjs`, `tests/isswf-brief-methodology-core.mjs` if present.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the ledger has focused fixture tests; missing: a methodology usage report (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse `triggerResources` and the brief entry parsing; no second parser of the Methodology considered field.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `docs/en/operations.md:345` (`ledger`); Engram project `isswf`, search "methodology usage report retrospective".
- Checks and expected evidence: `node tests/isswf-ledger.mjs .`, `node tests/isswf-misses.mjs .`, `node tests/isswf-plan-commit-guard.mjs .` (consumer of the brief methodology core), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Run the new command once on this checkout's I0108 records and state the counts in the attempt record.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change adds one command paragraph to an existing guide and one line to the procedure.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one read-only command beside an existing one.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: trigger does not apply.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each criterion has a cheap local failing test on fixture records first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 2; V001 (pass on the stale base a0101bf0, not valid for integration).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a865630f4747ec1110f6f77e7ee140f330e180bb
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J012. r2 changes only the base: r1 named a stale local `initiative/I0108` ref (a0101bf0, before J003) instead of the remote tip, so A001 was built without J002, J007, J004, J010 and J012; A002 carries A001's commits onto this base.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j021r2`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J021/A002.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
