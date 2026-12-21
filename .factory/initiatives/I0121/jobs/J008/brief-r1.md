# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J008, r1
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J008; the operator: "Los workflows por cierto hay que revisarlos porque creo que no están reflejando todas las referencias, skills, principios de las que hacen uso".
- Trusted authorization reference: the I0121 start, and the plan Decisions of 2026-12-21, which quote the operator: "Todas las integraciones de 121 quedan aprobadas" and "Si puedes paralelizar adelante".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0121-j008-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing and isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0121-J008-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001 to J004's code is not on `main`: confirm lines in the worktree).

## Objective

- Observable outcome: the workflow diagram cites, at the step that uses it, every skill, role, reference and host guide the flow uses, in English and Spanish, and `workflow-flow.mjs --check` fails when a tracked one is neither cited nor excluded with a reason.
- Why this work is needed: the diagram has no stale link but leaves out many resources, and nothing detects a new one.
- Size: M, one data file in two languages, one coverage rule in the generator with its tests, and four regenerated files.

## Scope and acceptance

- Impact map: read at the target base.
  - Data: `docs/diagrams/flow.json`: 10 nodes (`you`, `coord`, `interview`, `research`, `diag`, `plan`, `worker`, `review`, `pr`, `ok`), 30 questions with `cites`, and guards.
  - Generator: `tooling/maintenance/workflow-flow.mjs:32` (`repositoryFiles`, the files at `HEAD`), `validate` (up to `:102`), `localize`, and `:459-485` (generation and `--check`). It checks paths at `HEAD`, so commit a new file before citing it.
  - Skills not cited: isswf-e2e, isswf-observability, isswf-handoff, isswf-issue, isswf-triage, isswf-setup, isswf-howto, isswf-director, isswf-understanding.
  - References not cited: coordinator dispatch, review-dispatch, records, integration, closing, recovery, issues, version-advisory; roles planning, retrospective, tdd, worktrees; the reference files of isswf-pr, isswf-writing, isswf-e2e, isswf-issue, isswf-director and isswf-understanding. Roles not cited: delivery, retrospective. No file under `.agents/hosts/` is cited.
  - Consumers: `docs/en/workflow.html`, `docs/es/workflow.html`, `docs/en/workflow.svg`, `docs/es/workflow.svg` (both READMEs show the images); `.github/workflows/pages.yml` publishes the pages; `tools/check-quality.mjs:327-328` runs the test and the check.
  - Tests: `tests/workflow-flow.mjs:92-97` (`mutate`, one failure per fixture) and `:180`; its spawn budget is 27 in `tooling/quality/test-budgets.json:128`.
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap in the generator.
  - Tests: each generator failure has a fixture; coverage has none.
  - Build: the generated files are committed, and `--check` compares them.
  - Dead code: Knip in the job tier.
  - Duplicated logic: reuse `repositoryFiles` and the citation path list in `validate`.
- Included paths or behavior:
  1. `docs/diagrams/flow.json`: cite each missing resource at the step that uses it. Extend an existing question where the resource supports its answer, and add a question only where none fits. Read each cited file first: the text must say what the file says, in both languages, and tell the reader when the resource applies.
  2. Coverage by step, at least: the coordinator references at the step that reads them (planning, brief, dispatch, records, issues, review-dispatch, integration, closing, recovery); every resource of the optional methodology trigger table; each role and its references; and how a role reaches each of the four agents (Claude, Pi, Codex, OpenCode), with their host guides.
  3. A skill outside the job flow (for example isswf-howto, isswf-director, isswf-setup or isswf-understanding) may be excluded with a reason, or cited where the flow really uses it. Decide from the files.
  4. Exclusions: a list in `docs/diagrams/flow.json`, each with a `path` (a file, or a directory ending in `/`) and a short English `reason`. They are maintenance data: they do not reach the generated pages or images.
  5. Coverage rule in `tooling/maintenance/workflow-flow.mjs`: every `.agents/**/*.md` file at `HEAD` is cited or excluded. It fails, naming the paths, on an uncovered file, an exclusion without a reason, an exclusion that matches no file, and a file both cited and excluded by its exact path. The existing missing-citation failure stays.
  6. Regenerate the four files with the generator and update "Maintain the interactive workflow flowchart" in `docs/en/development.md` and `docs/es/development.md`.
- Explicit exclusions: the content of the cited skills, roles and references; hand edits of generated files; new nodes or edges unless a step is really missing (say why in the attempt); the first-session animations.
- Acceptance criteria:
  1. Every tracked `.agents/**/*.md` file is cited at the step that uses it or excluded with a true reason; no trigger-table resource, coordinator stage reference or role in the job flow is excluded.
  2. The question and answer texts agree with the cited files, in both languages, and the Spanish is natural Spanish with full spelling.
  3. The coverage rule fails for each case in scope item 5, with a test for each, and passes on the repository.
  4. The four generated files match the data.
  5. The pages stay readable: no panel holds a wall of text, and the coordinator's visual check of both pages and both images shows no overflow or overlap.
- Checks and expected evidence:
  - `node tests/workflow-flow.mjs .`
  - `node tooling/maintenance/workflow-flow.mjs --check`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tooling/maintenance/workflow-flow.mjs tests/workflow-flow.mjs docs/diagrams/flow.json`
  - `git diff --check`
  - The worker also runs the job tier on its final commit, outside this list, and records its exit code and wall-clock time.
- Selected methods and required evidence: isswf-tdd for the coverage rule: a test-only RED commit that fails on an assertion, then the GREEN commit, in the attempt template form. The RED must not depend on the repository data being complete. isswf-writing for the texts: name the reader, and show for each changed node which file supports each statement.
- Methodology considered:
  - isswf-writing: selected: the diagram text is documentation for people, in two languages.
  - isswf-interview: not selected: the plan states the outcome and the operator chose the job (Decisions 2026-12-21).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: selected: the data file gains an exclusion list and the generator a rule over it.
  - execution principles: not selected: no parallel ownership, retries or migrations inside the job.
  - verification principles: not selected: focused fixtures and the generator check cover the rule.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the generator test has a cheap failure seam.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary, access or sensitive data changes.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → the exclusion shape and the coverage rule; `.agents/skills/isswf-writing/references/human-documents.md` → the diagram texts; `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the generator change.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bca00d6b1f5f7a26b02a07e0e63e0c4d15a1ceaf
- Referenced input paths: `.factory/initiatives/I0121/plan.md`, and the data, generator, tests and guides in the impact map.
- Grounding or prior evidence: `docs/diagrams/flow.json` against the tracked `.agents/**/*.md` files at the target base (the gap list in the impact map); the trigger table and the stage references in `.agents/skills/isswf-coordinator/SKILL.md`; `docs/en/development.md:263-276` (how the diagram is maintained).
- Pending decisions: None.
- Context gaps, when relevant: the worker does not open a browser; the coordinator does the visual check with the installed Chromium before the review.

## Dependencies and ownership

- Dependencies: J004, integrated (a55e8c4d). J005 and J006 run at the same time. J006 may change `.agents` texts but adds no file there.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j008-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0121/jobs/J008/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0121-j008-a001`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
