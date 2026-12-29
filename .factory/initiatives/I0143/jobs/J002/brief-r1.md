# Job brief

## Identity and authorization

- Job ID and brief revision: I0143 J002, r1
- Source issue or request: `.factory/initiatives/I0143/plan.md`, J002.
- Trusted authorization reference: the plan Decisions 2026-12-29, the answer "Si" to J002 as a short optional reference with two lessons of the pilot.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0143-j002-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: the coordinator did the pilot that the text describes. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0143-J002-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: in any project that uses isSWF, the coordinator proposes a property test when a change suits one, the worker writes it well and the reviewer knows what to look for.
- Why this work is needed: the pilot of this initiative found a real defect of the guard and showed how such a test goes wrong. The factory must help the developments made with it, not only its own code.
- Operator sees or pays: yes: each new brief decides one more optional method, and a test of this kind is proposed when it suits. No new cost by itself.
- Size: M
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `.agents/skills/isswf-coordinator/SKILL.md`, "Optional methodology triggers" (line 90): the one place that says when an optional resource applies. A new row makes each new or changed brief decide it, because `tools/isswf-brief-methodology-core.mjs` reads the names from this table for the commit guard, and `tools/isswf-dispatch-core.mjs` asks that the task of a worker names each selected resource.
  - `.agents/roles/references/property-tests.md`: new, the method. `.agents/roles/worker.md` ("When the brief selects TDD", line 32) and `.agents/roles/references/review.md` ("Selected-method evidence", line 74) point to it.
  - `tools/factory-package.mjs` (line 102): the list of packaged files; without it an installed factory lacks the text.
  - `tests/isswf-plan-commit-guard.mjs` (line 453) holds the names of the table. `docs/diagrams/flow.json` asks each trigger in the diagram, and `tooling/maintenance/workflow-flow.mjs` writes `docs/en/workflow.html`, `docs/es/workflow.html` and their images from it.
  - Texts: `docs/en/reference.md` and `docs/es/reference.md`, `GLOSSARY.md` and `GLOSSARY.es.md`, `CHANGELOG.md`.
- Included paths or behavior: the files above, and the registers that a packaged file needs.
- Explicit exclusions: no skill, tool, guard or dependency of its own; no property test in other parts of isSWF; TLA+ stays in `docs/en/future-actions.md`.
- Other projects: the text names no language, library, folder or command of this repository.
- Acceptance criteria:
  1. The table says when a property test suits a change: a parser, a validation, a permission or a calculation whose input has many forms and for which one rule in plain words holds. The brief holds that rule.
  2. The reference tells the worker to use the library that the project already has, or a small generator with a seed when it has none, to install nothing without permission, to print the seed and the literal input of a failure and to keep each real failure as an ordinary test.
  3. It tells the reviewer to check that the expected result does not come from the code under test and that the test fails with a fault made on purpose.
  4. It holds the two lessons of the pilot: build valid variants by layers, and only the taught forms are tested, so it does not replace the review.
  5. It is short: at most 450 words.
  6. The method, followed as written, works in a project in another language, without the folders of isSWF and without a library for it.
- Checks and expected evidence: all exit 0. The acceptance is mostly the sense of a text, which no test covers, so the review is semantic.
  - `node tests/isswf-plan-commit-guard.mjs .`
  - `node tests/worker-methodology.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/maintenance/workflow-flow.mjs --check`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - the trial of criterion 6 in a disposable Python project, whose result the attempt records.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the names of the table and the links are tested; the text is reviewed.
  - Build: one more file in the package list; the full check at the close covers the package.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none.
- Selected methods and required evidence:
  - isswf-writing: the text is for agents, short, with one procedure and no repeated rule of another reference.
- Methodology considered:
  - isswf-writing: selected: the job writes an instruction for agents.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the pilot gave the facts.
  - planner: not selected: one reference and its pointers.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel or repeated operations.
  - verification principles: not selected: the trial and the review cover the acceptance.
  - isswf-debug: not selected: the cause is read in the code.
  - isswf-tdd: not selected: the change is a text; the names of the table already have a test.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: a text about tests, with no access boundary.
  - isswf-performance: not selected: nothing runs.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: None..
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the job changes the shared methodology.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 7f65ee795911ab38aebf860f5eeca8a882c12ff0
- Referenced input paths: `.factory/initiatives/I0143/plan.md`
- Grounding or prior evidence: the records of J001, J003 and J004 of this initiative. J001: random pairs of variants gave invalid commands until the test built them by layers; the test found one real defect. J004: the reviewer found five defects of forms that the test did not write, and after it learned one of them the test found the same defect by itself. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J004, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0143-j002-a001`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the text and its pointers, the trial, then the attempt record.
- Delivery destination: `origin`, branch `i0143-j002-a001`, integrated into `initiative/I0143`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The pull request to `main` waits for the operator, who sees the result of the pilot first.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
