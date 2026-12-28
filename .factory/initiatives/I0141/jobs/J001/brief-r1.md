# Job brief

## Identity and authorization

- Job ID and brief revision: I0141 J001, r1
- Source issue or request: `.factory/initiatives/I0141/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-28, the origin of the initiative.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Records of I0141 on `main`. Reading, on this machine only, of this project's own records and of the Claude Code sessions of this checkout.
- Operation ownership: coordinator inline.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`
- Coordinator-assigned ID; do not reuse it: I0141-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the operator knows why the interview is never proposed, which questions came too late, and what a guard could check.
- Why this work is needed: the operator says that no question was ever put to them in advance.
- Size: S, a reading of the declined interviews and of the skill that proposes them.
- Job kind: ordinary
- Indicative time: unknown; no finished job of this kind has a recorded time.

## The rules, written before the cases are classified

1. Questions: every use of the question dialog, and every message of the coordinator that names an interview, in the interactive sessions of this checkout. A question is `before` when it was put before the first brief of the work it is about, and `after` otherwise.
2. A late answer is a message where the operator adds or changes scope, a product choice or a limit of work that already has a brief. It is `askable` when a question that needed nothing unknown at that time would have found it, and `not askable` when it depends on a result seen later or is a new wish.
3. Noise is an initiative whose operator messages, after its first brief, change nothing of its scope.
4. Each candidate guard is run on the first brief of each initiative of the interval. It stops rightly an initiative with an `askable` late answer, and by mistake one that is noise. An initiative with neither is reported apart.
5. The coordinator classifies its own past work, so every classified case cites its record and quotes the operator, and a doubtful one is marked.

## Scope and acceptance

- Impact map:
  - No code, guide or instruction changes in this job, so there are no consumers.
  - The change that it may propose would touch the skill, its trigger (`.agents/skills/isswf-coordinator/SKILL.md`, table and the paragraph below it), `references/planning.md:7`, `.factory/templates/job-brief.md:33`, `tools/isswf-brief-methodology-core.mjs:26-46` and `docs/en/guards.md:141` with its Spanish mirror.
- Included paths or behavior:
  - The initiatives whose first brief is from 2026-12-17 to 2026-12-28, and the interactive sessions of that interval. The count of declined interviews covers every brief.
- Explicit exclusions: any change of a skill, a guard or a template; sessions of other projects; quotes with private data.
- Other projects: the result says whether each proposed check works in a project with other habits and no old briefs.
- Acceptance criteria: the five of J001 in the plan.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: not applicable, no code.
  - Tests: no new test.
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: none.
- Selected methods and required evidence: None.
- Methodology considered:
  - isswf-writing: not selected: only records are written.
  - isswf-interview: not selected: the operator raised the subject and the guard, and decides on the result before anything is built (Decisions 2026-12-28).
  - researcher: not selected: a dispatched researcher only has Read, and this work needs searches and counts.
  - planner: not selected: one job.
  - design principles: not selected: no data shape or boundary changes.
  - execution principles: not selected: no run is repeated automatically.
  - verification principles: not selected: the job counts and reads records.
  - isswf-debug: not selected: the cause is a habit or a rule, not a defect of code.
  - isswf-tdd: not selected: no code.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no access changes.
  - isswf-performance: not selected: nothing is measured for speed.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: no review.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: None.

## Independent review

- Required: no: the job changes no product file, and anyone can check each classified case against the record it names.
- Criteria: not applicable.
- Constraints: not applicable.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 15ec9aa04da1c5d3ca278e9288848ee147fd70d8
- Referenced input paths: `.agents/skills/isswf-interview/SKILL.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `.agents/skills/isswf-coordinator/references/planning.md`, `tools/isswf-brief-methodology-core.mjs`, `tools/isswf-plan-commit-guard-core.mjs`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, for I0141 records only.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none; the coordinator does the work.
- Checkpoint cadence or stopping point: one, when the result is written.
- Delivery destination: `origin/main`, records only.
- Finite cumulative actor/correction-call and cost limits: no model call.
- Commit policy: records-only commits with no attribution trailers.
- Integration decision: not applicable, no code.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
