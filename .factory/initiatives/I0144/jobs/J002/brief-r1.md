# Job brief

## Identity and authorization

- Job ID and brief revision: I0144 J002, r1
- Source issue or request: `.factory/initiatives/I0144/plan.md`, J002; P1 of `.factory/initiatives/I0144/report.md`.
- Trusted authorization reference: the plan Decisions 2026-12-30, "Ok adelante con tus recomendaciones".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0144-j002-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: the coordinator measured the problem in J001. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd, isswf-performance.
- Coordinator-assigned ID; do not reuse it: I0144-J002-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: the close of an initiative takes less time and no longer fails because a repeated script ran out of time.
- Why this work is needed: 79 scripts run twice on the same code. The full check took 297 s as it is and 84 to 106 s without them, and five of the six scripts that failed by time in I0143 were repetitions.
- Operator sees or pays: yes: a shorter close. No cost.
- Size: M
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-verify.mjs` (`planCounts`, line 375; the validation of `counts`, line 217): only one check may have `counts`. It must accept more than one with the same module. A check with the field is never counted itself.
  - `tooling/quality/spawn-counter.mjs`: the module preloaded in each earlier `node` check. In a run of the runner, the first process of a check also gets a temporary folder of its own and the Git settings that `check-quality` gives, and the log names that folder.
  - `tools/check-test-budgets.mjs` (`fromRow`, `finishedRows`): the reader of the list. Both functions move to `tooling/quality/test-budgets.mjs`, so that `tools/check-quality.mjs` uses the same ones.
  - `tools/check-quality.mjs` (`scriptTask`): takes the result of a passed row for a test of its table.
  - `.factory/verification.json`: the row `check-quality` gets `counts`; the hashes of `derivedFrom` files that change.
  - Tests: `tests/isswf-verify.mjs` (line 793), `tests/check-test-budgets.mjs` (line 240), `tests/check-budgets.mjs`, and the budgets in `tooling/quality/test-budgets.json`.
  - Texts: "Process counts for one check" in `docs/en/verification.md` and `docs/es/verification.md`, the budgets paragraphs of `docs/en/development.md` and its mirror, `CHANGELOG.md`, `tooling/quality/stale-statements.json`.
- Included paths or behavior: the files above.
- Explicit exclusions: the CI workflow; the limits and budgets of any script; the rows of the job tier.
- Other projects: the field stays optional. A file with one `counts`, or none, behaves as today. What the module of a project does is its own.
- Acceptance criteria:
  1. In a run that started both, `check-quality` starts no script whose own row (`node <script>` or `node <script> .`) passed and left a count. It runs any other one as before.
  2. A script that left something in the temporary folder of its row is run again by `check-quality`, whose own check then fails and names it.
  3. Without the list, or with one that is unreadable or of another project, `check-quality` runs every script.
  4. Two checks with `counts` and different modules are refused; with the same module, each one gets the finished checks before it, without the other checks that have the field.
  5. The budget of a script taken from a row is still judged by its count. Its time is not judged, because it ran beside other rows with a limit of its own.
  6. The initiative tier is measured before and after on the same computer.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-verify.mjs .`
  - `node tests/isswf-verify-stale.mjs .`
  - `node tests/isswf-verify-records.mjs .`
  - `node tests/check-test-budgets.mjs .`
  - `node tests/check-budgets.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - the measurement of criterion 6, whose result the attempt records.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the field and its reader have tests; the reuse in `check-quality` has none yet.
  - Build: not affected; no packaged file is added.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the reader of rows is shared instead of copied.
- Selected methods and required evidence:
  - isswf-tdd: a failing test before each change of behavior, in commits apart.
  - isswf-performance: the tier before and after, on the same computer.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in two guides.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the audit measured the facts.
  - planner: not selected: one field and its two readers.
  - design principles: not selected: it extends a field that exists.
  - execution principles: not selected: the order of the checks does not change.
  - verification principles: not selected: tests and the measurement cover the acceptance.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: each criterion has a cheap test.
  - property tests: not selected: the list has few forms, and each one is a case.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: no access boundary changes.
  - isswf-performance: selected: the job exists to save time.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for each selected skill.

## Independent review

- Required: yes, combined: the job changes what the close of an initiative checks.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): dbe6a147254bece89d55d4a3caf79c5f646507a8
- Referenced input paths: `.factory/initiatives/I0144/plan.md`, `.factory/initiatives/I0144/report.md`
- Grounding or prior evidence: the measurements of the report. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0144-j002-a001`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: tests, change, measurement, then the attempt record.
- Delivery destination: `origin`, branch `i0144-j002-a001`, integrated into `initiative/I0144`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The operator granted the merge to `main` on green CI.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
