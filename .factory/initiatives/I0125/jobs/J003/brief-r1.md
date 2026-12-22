# Job brief

## Identity and authorization

- Job ID and brief revision: I0125 J003, r1
- Source issue or request: `.factory/initiatives/I0125/plan.md`, J003.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0125 ("Dale!") and the rule that isSWF guards act only where isSWF is configured.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0125-j003-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0125-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: `isswf dispatch` refuses a job review when the job already has as many review records as its brief allows, and says how to continue.
- Why this work is needed: the round limit is only prose today. The check is preventive: no recorded violation is known, and the operator chose it knowing that.
- Size: S, one more condition in the dispatch check with its tests, template text and guide text.
- Indicative time: about 10 minutes, a guide and not a limit. Source: 19 finished first attempts of S jobs from I0114 to I0123, median 10.2 minutes, range 4.6 to 28.3 (the measurement is described in `.factory/initiatives/I0124/jobs/J002/brief-r1.md`).

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-dispatch-guard-core.mjs:31` `CONDITION_NAMES`, `:396` `checkKeepWhole` (the model for a condition that reads the brief and a dated `## Decisions` entry through `decisionEntries`), `:408` `checkCall` (the reviewer branch, after `verifyHandoff`) and `:471` `validateDispatch`. The core has no Node imports; `io.list(dir)` returns `{ name, kind }` entries.
  - `tools/isswf-dispatch-core.mjs:1439` turns the condition name into the refusal code `refused-<name>`.
  - `tools/isswf-flow-core.mjs:199` `budgetOf`, which reads "<n> review round(s)" in digits or words, one to five, from any text it is given. Its only caller is `tools/isswf-flow.mjs:332`, which passes the whole brief.
  - `tools/isswf-review-prepare.mjs:749` prints `review-record: <path>` in the reviewer's task: the preparation creates that record before the dispatch, so it is already in the directory when the check runs.
  - `.factory/templates/job-brief.md:74`, the budget line, whose wording `tests/host-portability.mjs:768` to `:770` pins.
  - `docs/en/operations.md:93` and `docs/es/operations.md:93`, the last of the numbered conditions.
  - Tests: `tests/isswf-dispatch-guard.mjs:144` (keep-whole, with an in-memory `io` whose `list` returns only directories) and `tests/isswf-dispatch.mjs:2276`.
  - 197 of the existing briefs already write "<n> review rounds" on the budget line, 134 of them as "three review rounds".
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the files above; no current test covers a review budget at dispatch.
  - Build: none.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: `budgetOf` already parses the count; reuse it instead of a second parser.
- Included paths or behavior:
  1. Condition 8, `review-budget`, for a reviewer of a job. The budget is the count that `budgetOf` reads in the brief's `Finite cumulative actor/correction-call and cost limits` bullet, and only there: a round count elsewhere in the brief is not the budget. The spent rounds are the `V<nnn>.md` files of the job's directory in the checkout, without the one the task names as `review-record`. The launch is refused when the spent rounds reach the budget plus the extra rounds the plan records.
  2. An extra round is a dated `## Decisions` entry that names the job as a whole word and says `one extra review round`, for example `- YYYY-MM-DD: J003 one extra review round: <reason>`. Each entry allows one more round.
  3. The refusal names the spent rounds, the budget and the form of that entry.
  4. A brief whose budget line has no readable count is not refused. A code-only review has no job, so it is not checked. Workers, researchers and planners are not checked.
  5. A review that ended with a technical failure and left its record counts. The rule is in `.agents/roles/references/feature-delivery.md`: "A technical failure consumes the applicable call/attempt budget and blocks or waits for recovery within the remaining grant; it does not authorize a replacement actor or retry."
  6. The template's budget line tells the author to write the ceiling as `<n> review rounds`, the form the check reads. The pinned sentences stay.
  7. Both guides describe the condition, what counts and how the operator allows one more round.
- Explicit exclusions: the default limit of three rounds and two correction cycles, a check of the correction budget, `.agents/roles/references/feature-delivery.md` (reserved), the behavior of `isswf-flow`, existing briefs, and any guard on a host's tool calls (J002).
- Acceptance criteria:
  1. A review within the budget starts; the first one beyond it is refused with code `refused-review-budget`, before acpx starts, on a call for `claude` and for `pi`.
  2. The record being prepared is not counted, and a job with a budget of three can run its third review.
  3. One recorded decision lets exactly one more review start; an entry for another job, or the words outside `## Decisions`, do not count.
  4. A brief without the readable count, one that states a count only outside the budget line, and a code-only review are not refused by this condition.
  5. In a project without a `.isswf/` or `.factory/` directory the check does not act: the dispatch keeps its present refusal for the missing state directory, and a test shows it.
  6. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-dispatch-guard.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-dispatch-guard.mjs .`: a commit that only adds the tests of the condition fails, and the commit that adds it passes. The template and guide wording has no honest RED; the attempt says so.
  - isswf-writing: the guides stay readable for people, and the template states the form once.
- Methodology considered:
  - isswf-writing: selected: the job changes a record template and both operations guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the repository and its history.
  - planner: not selected: one S job.
  - design principles: selected: the check adds a condition to a shared contract.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the dispatch guard test has a cheap behavioral seam.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no slowness.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: where the budget line is selected and why the count parser stays single. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a legitimate review that the condition would refuse. It names each gate-tamper flag of the diff (`gate-tamper:check-tool`, because a guard file changes) with its conclusion.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d0f17361f32e2fe9721ec92a2d1a6b5ce826f24d
- Referenced input paths: `.factory/initiatives/I0125/plan.md`, `.agents/hosts/claude-code.md`, `.agents/roles/references/feature-delivery.md`, `tools/isswf-plan-core.mjs`, `tools/isswf-handoff-core.mjs`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0125-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0125/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0125-j003-a001`, integrated into `initiative/I0125`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
