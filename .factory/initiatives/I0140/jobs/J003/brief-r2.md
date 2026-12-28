# Job brief

## Identity and authorization

- Job ID and brief revision: I0140 J003, r2
- Source issue or request: `.factory/initiatives/I0140/plan.md`, J003.
- Trusted authorization reference: the plan Decisions 2026-12-28, where the operator proposes this look and then approves it as J003 ("Dale! Todo aprobado").
- Request mode: started; correction before the first review. Attempt A001 made r1. Run on this repository, it joined jobs of I0058 to I0093 with the ones of today, because the reviewer had gone back to an earlier model, and it could not read 273 jobs. This revision changes the group and the accepted forms, and nothing else.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0140-j003-a001` in its worktree. No push, no model call, no change to `.factory/dispatch-selection.json`.
- Operation ownership: a worker implemented r1; the change of r2 is coordinator inline, because it is a few lines in one module and its test. The coordinator owns Git remote operations, review and integration.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0140-J003-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes.

## Objective

- Observable outcome: `isswf-misses.mjs models` reads the records of a project and says, for each row of the automatic table, how many jobs passed their first review with the models in use, what they cost and whether that suggests another worker. The coordinator runs it when an initiative closes in automatic mode, and the setup runs it when a user changes to automatic.
- Why this work is needed: the first table rests on few jobs of one project (`.factory/initiatives/I0140/results.md`). Another project can need less or more.
- Size: M, one new reading of the records, two instructions that use it and two small corrections left by J002.
- Job kind: ordinary
- Indicative time: about 20 minutes, the time of attempt A002 of J002.

## The command

`node <factory-root>/tools/isswf-misses.mjs models --project <abs> [--all]` prints one JSON object and writes nothing.

- **Counted job:** it has a review `V001` whose aggregate verdict is `pass` or `fail`; every attempt before that review has the same worker model and effort; and the size, the worker and the reviewer can be read. An attempt with `Review round:` 2 or more is after that review. Work of the coordinator is left out. A job that cannot be read is counted in `unread` and never guessed.
- **Model and effort:** the values of `Requested model and effort:` and of `Reviewer profile, model, and effort:`, in the forms that the tools write and that recent records use: `` `sonnet`/`medium` ``, `sonnet, medium` and `requested opus, effort low`, each with or without code marks and with a slash, a comma or a space between the two values. Any other form is unread.
- **Row:** `hard` when the latest brief says so and the table has that row, otherwise the size; the same rule that `selectionEntry` applies.
- **Group:** the jobs of one row whose worker and reviewer are the ones in use now: the entry of the row or, without one, a fixed entry of that role under any host. Going back in time through the jobs of that row, a group ends at two jobs in a row with another worker or reviewer; a single one, for example from an `Override:` line, is skipped. So a change of the table or of the reviewer starts a new group by itself, also when it goes back to an earlier model. A group holds its latest 20 jobs, by the time of their first review.
- **When it is due:** in automatic mode, with 20 or more counted jobs whose first review is later than the last look. The last look is the latest line `- Coordinator <UTC timestamp>: models looked at.` in the `## Decisions` of any plan. Without one, every counted job is new. In fixed mode it is never due. `--all` gives the groups in any mode and without waiting for 20.
- **Advice for each group:**
  - fewer than 10 jobs: `not-enough-data`;
  - less than 50% passed: `stronger-worker`;
  - 90% or more passed, with 20 jobs: `cheaper-trial`;
  - otherwise `keep`.
- **Cost:** the sum of every attempt and review of a job, averaged over the jobs of the group whose runs can all still be read, and the number of those jobs. It informs and does not change the advice. Without one it is `null`.
- **Output:** `{ ok, mode, due, newJobs, needed, lastLook, groups: [{ row, worker, reviewer, passed, failed, share, cost: { usd, jobs }, advice }], unread, line }`. `line` is the line to copy into the plan after the look. When it is not due and `--all` is absent, `groups` is empty.

## Scope and acceptance

- Impact map:
  - `tools/isswf-misses.mjs`: `parseArgs` and `run` hold the subcommands; `ledger` and `methodology` are the pattern to follow.
  - `tools/isswf-ledger-core.mjs`: `buildLedger` reads the size, attempts and reviews of each job through `read` and `list`. Reuse its readers where they fit; its output does not change.
  - `tools/isswf-plan-core.mjs`: `jobSize`, `SIZE_LINE`, `isHardJob`, `decisionEntries`. `tools/isswf-record-check-core.mjs`: `aggregateVerdictOf`, `parseTimestamp`. `tools/isswf-dispatch-guard-core.mjs`: `selectionEntry` and its table check, the one reader of a selection.
  - `tools/isswf-run-usage-core.mjs:843`: `attemptUsages` gives the cost of the runs that a record names.
  - `tools/project-state.mjs`: `primaryCheckout`, from J002.
  - `tools/isswf-flow.mjs:320`: reads the selection of `--project`; `primary` is already computed at `:118`.
  - `tools/isswf-integrate.mjs` and `tools/isswf-acceptance-core.mjs` also use the misses code and must not change in behavior.
  - Instructions: `.agents/skills/isswf-coordinator/references/closing.md`, "Steps"; `.agents/skills/isswf-setup/SKILL.md`, the question on the two modes.
  - Guides, each with its Spanish mirror: `docs/en/review.md:57`, the paragraph of the ledger; `docs/en/guards.md`, where it describes the automatic mode; `docs/en/future-actions.md`, if it still proposes this work; `CHANGELOG.md`.
  - Package and checks: `tools/factory-package.mjs`, `tools/check-quality.mjs`, `tooling/quality/knip.json` and the `covers` lists of `.factory/verification.json`, if a module is added or a new import needs it.
  - Tests: `tests/isswf-ledger.mjs`, `tests/isswf-misses.mjs`, `tests/isswf-flow.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior: the files above.
- Explicit exclusions: any change to the selection file by the command; a model call; advice about the planner, the researcher or the reviewer, except the sentence of criterion 5; a new field in the records; a guard or a pane; a change to this repository's own selection.
- Other projects: the command reads the state directory of the project that it is given. Its thresholds and texts name no model, initiative or path of isSWF.
- Acceptance criteria:
  1. The command follows "The command" above, for each advice, each limit (9 and 10 jobs, 19 and 20, 50% and 90%) and each accepted form of the model.
  2. A job with attempts of two models before its first review, one made by the coordinator, one with an inconclusive review and one with free text in the model are not counted. The last one is in `unread`.
  3. After a change of the reviewer or of the table, the jobs before it are in no group, also when the models are the ones of an earlier time.
  4. The line that the command prints is the one that it reads: with it in a plan, the same project is not due.
  5. The closing steps tell the coordinator to run the command in automatic mode and, when it is due, to bring each advice other than `keep` to the operator in the message of the open proposals, to change nothing without an answer, and to write the line in the plan. They say that a change of the reviewer needs an exam with known defects, because a reviewer that finds less makes this share go up.
  6. The setup runs it with `--all` when a project that already has reviewed jobs changes to automatic, and shows its result before the first table. With `not-enough-data` it says so and shows the table as it is.
  7. A project without a selection file, or with a wrong one, gets an answer that names the fault, and no advice.
  8. `isswf-flow` reads the selection of the primary checkout when `--project` is a job worktree.
  9. `docs/es/review.md` says "checkout primario", as `docs/es/dispatch.md` does.
  10. It works on Linux and Windows, with records that have CRLF line ends, and in a project of another kind.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-ledger.mjs .`
  - `node tests/isswf-misses.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 to 4 and 7 in the ledger test; 8 in the flow test; 10 in the foreign projects test and the ledger test. Criteria 5, 6 and 9 are texts.
  - Build: a new module needs its place in the package list.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the size, the kind, the verdict and the table each have one reader, and must keep one.
- Selected methods and required evidence:
  - isswf-tdd: a commit with failing tests before the command, and another before the change of the flow. Each new case is seen failing by itself, not hidden behind an earlier assertion of the same script.
  - isswf-writing: the closing steps and the setup are for an agent; the guide is for a person.
- Methodology considered:
  - isswf-writing: selected: instructions and guides change.
  - isswf-interview: not selected: the operator proposed the look and accepted its limits (Decisions 2026-12-28); the thresholds are the coordinator's and are shown to the operator.
  - researcher: not selected: J001 already measured the records.
  - planner: not selected: one command and two instructions.
  - design principles: selected: a new output is read by two instructions.
  - execution principles: not selected: nothing is written or retried.
  - verification principles: not selected: the tests cover the acceptance.
  - isswf-debug: not selected: no unknown defect.
  - isswf-tdd: selected: the reading has a cheap seam.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: it only reads records of the project.
  - isswf-performance: not selected: no speed requirement.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: its advice can change what every later job runs with, and no existing test covers the reading.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e9f0815dd947094e380f00c6880cfc18064bece7
- Referenced input paths: `.factory/initiatives/I0140/plan.md`, `.factory/initiatives/I0140/results.md`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002, completed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0140-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief; the worker owns its attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` on `claude` by its selection entry: `sonnet` medium.
- Checkpoint cadence or stopping point: failing tests, the command, the flow, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0140-j003-a001`, integrated into `initiative/I0140`.
- Finite cumulative actor/correction-call and cost limits: one worker call for the implementation, already used, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
