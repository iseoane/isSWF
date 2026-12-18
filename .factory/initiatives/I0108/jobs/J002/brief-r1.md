# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J002, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J002 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j002` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J002-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: A commit that adds or changes a job brief whose `Methodology considered` declines `isswf-interview` with the reason "acceptance is written" (case-insensitive) and cites no operator decision of the plan's `## Decisions` is refused by the plan commit guard with a named reason; a decline that cites such a decision passes; the coordinator skill tells the coordinator to offer the interview to the operator in one line when it cannot cite one; en/es docs; Linux and Windows paths.
- Why this work is needed: in the committed briefs `isswf-interview` is declined about 57 times and never selected, 48 of them with "acceptance is written" (plan Decisions, 2026-12-18, stage 1 of the workflow review). The coordinator writes the acceptance itself and then declines the interview because it is written, so the operator is never asked.
- Objective (plan): The plan commit guard refuses the interview decline reason "acceptance is written" unless the brief cites an operator decision in the plan's `## Decisions`
- Size: S, one guard rule and its tests.

## Scope and acceptance

- Included: `tools/isswf-brief-methodology-core.mjs` (the rule; keep it free of Node imports, it runs in hook runtimes), `tools/isswf-plan-commit-guard-core.mjs` `briefViolations` (pass it what the rule needs, such as the plan text of the brief's initiative, read the same way the guard reads other records: index or working tree), the coordinator skill `.agents/skills/isswf-coordinator/SKILL.md` (one line near the trigger table: when no operator decision can be cited, offer the interview to the operator in one line instead of declining it), `.factory/templates/job-brief.md` line 29 if its guidance must name the rule, the tests (`tests/isswf-plan-commit-guard.mjs` and, if the Pi and Claude paths both reach it, `tests/isswf-plan-commit-guard-parity.mjs`), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that describe the plan commit guard's brief check.
- Explicit exclusions: other I0108 jobs; existing committed briefs are not rewritten (the guard checks only briefs a commit adds or changes; a brief a merge carries unchanged stays unchecked, as now); persisted keys and record names stay unchanged; no change to grants or authority; the other decline reasons are not judged.
- Proposed citation rule (the worker may refine it if a test shows a better mechanical form, and must say so in the attempt): the decline cites a decision when its reason names `Decisions` and a date `YYYY-MM-DD` that starts an entry (`- YYYY-MM-DD:`) of the `## Decisions` section of the same initiative's `plan.md` as the commit would record it. A date with no such entry, or no date, is refused. If the plan cannot be read, the guard fails open as it does for every other fault.
- Acceptance criteria:
  1. A brief whose `isswf-interview` entry is `not selected:` with "acceptance is written" (any case) and no citation is refused at commit with a named reason that says to cite the operator decision from `## Decisions` or offer the interview.
  2. The same decline that cites an existing Decisions entry passes; one that cites a date with no entry is refused.
  3. A decline with another reason, and a `selected` interview, are unchanged.
  4. The coordinator skill says, in one line, to offer the interview to the operator when no operator decision can be cited.
  5. Linux and Windows: path handling uses the existing joiners or forward-slash record paths; CRLF briefs and plans parse the same; tests cover both.
  6. Focused tests for each criterion; en/es docs updated.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-brief-methodology-core.mjs:18-33` (`briefMethodologyProblems`); `tools/isswf-plan-commit-guard-core.mjs:112-126` (`BRIEF`, `briefViolations`) and `:250-262` (where briefs and plans are read in `checkPlanCommit`); `.agents/skills/isswf-coordinator/SKILL.md:83-103` (trigger table and its `Methodology considered` rule); `.factory/templates/job-brief.md:29`; `tests/isswf-plan-commit-guard.mjs` (existing brief cases); Engram project `isswf`, search "interview declined acceptance is written".
- Checks and expected evidence: `node tests/isswf-plan-commit-guard.mjs .`, `node tests/isswf-plan-commit-guard-parity.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the skill and doc changes are one line each in existing text.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: not selected: trigger does not apply.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: each criterion has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: no trust boundary changes; the guard enforces a process rule and fails open.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3c6aff400d8879ad8360ba088df402ca61e47a54
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J042.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j002`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J002/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
