# Job brief

## Identity and authorization

- Job ID and brief revision: I0124 J001, r1
- Source issue or request: `.factory/initiatives/I0124/plan.md`, J001, and `.factory/initiatives/I0124/prompt-audit.md`, findings F2 and P3.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0124 ("Ok a ambas"). The start covers the role profiles, which `REVIEW.md` lists under "Always needs a person".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0124-j001-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0124-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the four standing instruction files keep only the rules that still earn their place, each with its reason where the text does not make it clear, and the attempt names the rules a guard could enforce.
- Why this work is needed: these files are loaded in every coordinator, worker or reviewer session. Rules were added after each incident and few were removed. Text that a guard already enforces, or that another place already says, costs attention and can contradict its other copy.
- Size: M, a judgment on each rule of four instruction files, with an independent review of what is removed.
- Indicative time: about 20 minutes, a guide and not a limit. Source: 11 finished first attempts of M jobs from I0114 to I0123, median 18.2 minutes, range 5.3 to 33.3 (the measurement is described in `.factory/initiatives/I0124/jobs/J002/brief-r1.md`). A careful reading of every rule may need more: finish the work and say so.

## Scope and acceptance

- Impact map: read at the target base.
  - The files and their size there: `AGENTS.md` 96 lines, 1647 words, 12059 bytes; `.agents/skills/isswf-coordinator/SKILL.md` 212 lines, 4140 words, 29059 bytes; `.agents/roles/worker.md` 69 lines, 2001 words, 13613 bytes; `.agents/roles/reviewer.md` 49 lines, 1284 words, 9005 bytes.
  - F2: `AGENTS.md:58`, "If native dispatch is unavailable or not granted, report that limit; do not substitute advisory agents or another dispatcher". It is a prohibition: clarify that `isswf dispatch` is the route, and keep the prohibition.
  - P3: `.agents/roles/worker.md`, section Return: one paragraph of about 2,200 characters. Several of its rules are defined by the fields of `.factory/templates/attempt.md`.
  - Guards that already enforce rules, described in `docs/en/operations.md`: "Dispatch guard" (line 60), "Shell command guard" (105), "Branch guard" (135), "Record location guard" (145), "Plan commit guard" (152), "Records push guard" (179), "Codegraph guard" (196). The record check enforces the list at the top of each record template. `tools/isswf-integrate.mjs` refuses an integration that lacks its records, coverage, stamp or CI.
  - Tests that pin the coordinator skill: `tests/coordinator-split.mjs` requires every sentence of the old skill in the backbone or a reference, or an entry in its `REWORDED` or `REMOVED` map with a reason (lines 27 and 160); its `BACKBONE_RULES` (line 170) and `TRIGGERS` must stay in the skill, and it limits a paragraph to 1,400 characters.
  - Tests that pin sentences of the four files: `tests/host-portability.mjs` (lines 142-149, 169-187, 219-222, 305-309, 789, 804), `tests/worker-methodology.mjs`, `tests/worker-method-evidence.mjs`, `tests/isswf-plan-commit-guard.mjs:222` (the trigger table), `tests/release-package.mjs:320`.
  - Links into these files: other files point to headings of the coordinator skill, of `worker.md` and of `reviewer.md`. Search for each heading before you rename or remove it. `tools/isswf-brief-methodology-core.mjs` reads the trigger table.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the listed tests pin sentences; none tells whether a rule is still useful, which the review judges.
  - Build: none.
  - Dead code: none.
  - Duplicated logic: the job's own subject: rules stated in two places.
- Included paths or behavior:
  1. Read the four files rule by rule: `AGENTS.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `.agents/roles/worker.md`, `.agents/roles/reviewer.md`. Decide for each rule: keep, reword, merge, move or remove.
  2. A rule is removed or merged only for one of three reasons, with its evidence:
     - enforced: a guard, check or tool refuses the wrong action. Name it, open its code and confirm it covers the same condition on both hosts. Keep the text when the guard covers only part of the rule, when it may not be loaded, or when the reader needs the rule to act correctly the first time.
     - said elsewhere: name the place that keeps it, and confirm that the reader of this file opens that place at the moment the rule applies.
     - no longer applies: show the code or record that proves it.
     When you doubt, keep the rule.
  3. No permission, limit, safety or recovery rule is lost, weakened or made conditional. This includes what a grant covers, what a start does not cover, the budgets, unknown writers, partial work, and every "do not" about push, merge, deployment, installation, secrets or other hosts. These may be merged only when the remaining sentence says the same.
  4. A mandatory rule that stays and whose reason is not clear gets it in a short clause. Do not invent a reason: when the code, a record or Git history does not show it, list the rule as "reason not found" in the attempt.
  5. F2 and P3 are judged with the same criteria, not applied as they come.
  6. Another file changes only to receive a moved rule, to keep a link valid, or to keep a test that pins a sentence in step with it. A test assertion changes only with its sentence, and still protects the rule. `tests/coordinator-split.mjs` records a removed sentence of the old skill with its reason.
  7. A replaced or removed statement goes to `tooling/quality/stale-statements.json` only when it is wrong now. A true sentence that only moved is not stale.
  8. The attempt record contains, in its summary: the table of every rule removed, merged, moved or reworded in meaning (file, rule, decision, reason, evidence); the rules a guard could check, with the data the check would read; the "reason not found" list; and lines, words and bytes of each file before and after. The table may be a second file, `.factory/initiatives/I0124/jobs/J001/rules.md`, linked from the attempt.
- Explicit exclusions: building a guard; `REVIEW.md`, `.agents/roles/references/feature-delivery.md` and `.claude/skills/project-release/`, which the operator reserves; the host guides, except a link; step 5 of `worker.md` as J002 wrote it, except wording that repeats another rule; any size target. A file that ends almost the same size is a valid result.
- Acceptance criteria:
  1. Each rule removed, merged or moved is listed with one of the three reasons and evidence that the reviewer can open.
  2. No permission, limit, safety or recovery rule is lost or weakened.
  3. Each mandatory rule that stays says why where the text does not already make it clear, or is listed as "reason not found".
  4. F2 and P3 have a decision with its reason.
  5. The rules a guard could check are listed as proposals with the data the check would read; no guard is built.
  6. The size of each file before and after is reported as a measurement.
- Checks and expected evidence: all exit 0.
  - `node tests/coordinator-split.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/worker-methodology.mjs .`
  - `node tests/worker-method-evidence.mjs .`
  - `node tests/isswf-plan-commit-guard.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence: isswf-writing: the audience is agents; each rule reads as one direct instruction, stated once, with its reason; the attempt says how this was checked.
- Methodology considered:
  - isswf-writing: selected: the job edits agent instructions.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the evidence is in the repository, its guards and its history.
  - planner: not selected: one job, no shared contract or state.
  - design principles: not selected: no data shape, contract or module boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: the acceptance is a judgment that the review makes, not a sweep over behavior.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: not selected: prose; a test that pins the wording would catch no behavior.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes; point 3 protects the authority rules and the review checks them.
  - isswf-performance: not selected: the size is a measurement, not a budget.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: none beyond the selected method.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide and the selected skill.

The checks follow step 5 of the worker profile at the target base. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. No test covers the acceptance, because it is a judgment on meaning: the review compares each removed or merged rule with its evidence and looks for a lost rule that the table does not list. Its task lists the exact `gate-tamper` token of each flagged path, if any.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 68c57dca4e345ef9881274ac5683bbb790d48791
- Referenced input paths: `.factory/initiatives/I0124/plan.md`, `.factory/initiatives/I0124/prompt-audit.md`, `AGENTS.md`, `REVIEW.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `.agents/roles/worker.md`, `.agents/roles/reviewer.md`, `.agents/roles/references/feature-delivery.md`, `.agents/roles/references/review.md`, `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`, `.factory/templates/attempt.md`, `.factory/templates/review.md`, `docs/en/operations.md`, `docs/en/development.md`, `tests/coordinator-split.mjs`, `tests/host-portability.mjs`
- Grounding or prior evidence: the impact map and the audit report.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J002 and J003, integrated in the target base.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0124-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0124/jobs/J001/A001.md` and `.factory/initiatives/I0124/jobs/J001/rules.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0124-j001-a001`, integrated into `initiative/I0124`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
