# Job brief

## Identity and authorization

- Job ID and brief revision: I0141 J002, r1
- Source issue or request: `.factory/initiatives/I0141/plan.md`, J002, and the section "Proposal" of `.factory/initiatives/I0141/interview-study.md`.
- Trusted authorization reference: the plan Decisions 2026-12-28, "Ok a todas".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0141-j002-a001` in its worktree. No push, no model call.
- Operation ownership: a worker implements. The coordinator owns Git remote operations, review and integration.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0141-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes.

## Objective

- Observable outcome: before the first brief of an initiative, the coordinator sends the operator one short message with what it assumes and up to four numbered questions. The plan keeps both, and the commit guard refuses the brief without them.
- Why this work is needed: in 34 initiatives the interview was offered once, and in 4 of them the operator corrected late something that a question could have found. Two written rules failed before, because nobody saw what the coordinator assumed.
- Size: M, one rule of the commit guard and the texts that teach it, in two languages.
- Job kind: ordinary
- Indicative time: about 20 minutes, the time of the M jobs of I0140.

## The rule

**The section of the plan.** `## Before the start`, a level-2 section above the first job. Each entry is one bullet that starts with a date and one of three words, and may continue on indented lines:

- `- YYYY-MM-DD asked: <question> Answer: "<the operator's words>"`
- `- YYYY-MM-DD assumed: <what the coordinator takes as given>`
- `- YYYY-MM-DD no questions: "<the operator's words>"`

The words are read in any case. An answer or the words of the operator need text between the quotes. A bullet with another form, an empty value or a `<...>` placeholder is a fault, and the refusal names its line and the three forms.

**The line of the brief.** `- Operator sees or pays: yes: <what>` or `- Operator sees or pays: no: <reason>`, in the "Objective" section of the brief and of its template. "Sees" is any change in what the operator reads or uses. "Pays" is a change in cost, accounts, subscriptions or models.

**When it holds.** Only for a new brief of an initiative that has no brief at `HEAD`. That exempts every initiative that already has one. The plan is read as the commit would record it, as the guard does now. A brief that a merge carries is not checked, and a fault in a lookup allows the commit, as now.

**What it refuses**, each with a message that says what to write:

1. the plan has no `Before the start` section, or the section has no valid entry;
2. an entry has a fault;
3. the brief lacks the line, or it has no value;
4. the line says `yes`, and the section has neither an answered question nor a `no questions` entry;
5. the project's `<state>/visual-surfaces.json` has a surface whose globs match a path in code marks in "Scope and acceptance", the field "Explicit exclusions" left out, and the section has neither of them, also when the line says `no`. A missing or malformed file leaves this point unjudged;
6. the decline of `isswf-interview` in that brief is not `not selected: see Before the start`. `selected` stays valid.

**What goes away:** the check of the phrase "acceptance is written" in `tools/isswf-brief-methodology-core.mjs`, for every brief, with its helper if nothing else uses it.

**What it cannot judge**, and the guide says so: whether the declaration is right, whether a question is good and whether an assumption is missing.

## The instructions

- Before the first brief of an initiative, the coordinator sends one message: what it assumes, then up to four numbered questions, each with its recommendation. It asks when the operator will see the change, when it affects cost, accounts or models, or when another option is reasonable. It never asks what the code or the records answer.
- It waits for the answers only when it asks something. With nothing to ask it lists the assumptions and continues.
- When the operator has said that they want no questions, it records their words and still lists the assumptions.
- The interview, one question at a time, stays for large or unclear work and for when the operator asks for it.
- An "ok" to a proposal does not answer a question that the coordinator did not ask.

These texts replace the ones that now say when to propose the interview and how to decline it. They do not repeat them.

## Scope and acceptance

- Impact map:
  - `tools/isswf-brief-methodology-core.mjs:24-60`: `briefMethodologyProblems` and `citesDecision`. The new check belongs in this module, which has no Node imports and is already packaged.
  - `tools/isswf-plan-commit-guard-core.mjs:246-275`: `briefViolations` already reads the plan and looks at `HEAD`. Its comment names the old phrase.
  - `tools/isswf-plan-core.mjs:158-170`: `decisionsSection`, `decisionEntries` and `isLevel2Heading`, the pattern for reading a section.
  - `tools/isswf-visual-surfaces-core.mjs`: `parseVisualSurfaces` and `matchVisualSurfaces`, the one reader of that file. Check that the hook runtimes can load it, because the guard has no Node imports.
  - `.agents/skills/isswf-coordinator/SKILL.md:99` (the trigger row) and `:113` (the decline). `tests/host-portability.mjs:535` fixes a sentence of the row.
  - `.agents/skills/isswf-coordinator/references/planning.md:7`, `references/brief.md` and `.agents/skills/isswf-interview/SKILL.md`, section 1 and its description. `tests/host-portability.mjs:543` reads that skill.
  - `.factory/templates/job-brief.md:33` and its "Objective" section.
  - `docs/en/guards.md:141`, `docs/en/reference.md:130` and `:151`, each with its Spanish mirror; the plan format in `docs/durable-work.md`; the entry of the interview in `GLOSSARY.md:97` and `GLOSSARY.es.md`; `CHANGELOG.md`.
  - `docs/diagrams/flow.json:88-103` and `:283-308`, the step that offers the interview, in both languages; `docs/en/workflow.html` and `docs/es/workflow.html` are generated from it.
  - `tooling/quality/stale-statements.json`: the statements that stop being true, in both languages.
  - Tests: `tests/isswf-plan-commit-guard.mjs:240-480`, `tests/isswf-plan-commit-guard-parity.mjs`, `tests/isswf-foreign-projects.mjs`, `tests/support/plan-commit-guard-fixture.mjs`, `tests/isswf-trace-reads.mjs:16`. Process counts are in `tooling/quality/test-budgets.json`.
- Included paths or behavior: the files above.
- Explicit exclusions: a new command or a change of `isswf-plan-edit`; a check outside the commit guard; the dispatch guard; a list of words that decides whether a change is visible; the briefs and plans already written.
- Other projects: the rule reads only the state directory of the project where the commit happens. Its messages name no file of this repository except as isSWF's own, with `<factory-root>/`.
- Acceptance criteria:
  1. The guard follows "The rule" above, with a test for each refusal and for each valid form.
  2. A later brief of the same initiative, a new revision of an old brief, an initiative whose brief is already at `HEAD`, and a brief that a merge carries are not held to it.
  3. A brief and its plan in one commit are read together, staged or with `-a`.
  4. A brief that declines the interview with "acceptance is written" and no citation is no longer refused for that phrase.
  5. The instructions say what "The instructions" above says, in one place, and the other texts link to it.
  6. The brief template and the plan format show the new line and section, and a brief written from the template with its placeholder is refused.
  7. The guides, the glossary and the flow page describe the new behavior in both languages, with the limits.
  8. It works on Linux and Windows with CRLF files, in a project of another kind with `.isswf`, and a repository without isSWF sees no change.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-plan-commit-guard.mjs .`
  - `node tests/isswf-plan-commit-guard-parity.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/isswf-trace-reads.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 to 4 and 8 in the commit guard tests and the foreign projects test; 6 with the real template. Criteria 5 and 7 are texts.
  - Build: no new module is expected; a new one needs its place in the package list.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the plan sections and the visual surfaces each have one reader, and must keep one.
- Selected methods and required evidence:
  - isswf-tdd: a commit with failing tests before the guard changes. Each new case is seen failing by itself, not hidden behind an earlier assertion of the same script.
  - isswf-writing: the skill, its references and the template are for an agent; the guides and the glossary are for a person.
- Methodology considered:
  - isswf-writing: selected: instructions and guides change.
  - isswf-interview: not selected: the operator read the study with this proposal and its weak point and answered "Ok a todas" (Decisions 2026-12-28); the assumptions are in the plan.
  - researcher: not selected: J001 is the study.
  - planner: not selected: one rule in one guard.
  - design principles: selected: the plan and the brief get a new form that a guard reads.
  - execution principles: not selected: nothing is written or retried.
  - verification principles: not selected: the tests cover the acceptance.
  - isswf-debug: not selected: no unknown defect.
  - isswf-tdd: selected: the guard has a cheap seam.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the guard protects a process rule and not a trust boundary.
  - isswf-performance: not selected: one more Git call in a commit that adds a brief.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the guard can stop the first commit of any initiative in any project.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b090f733bbd05844ccfdc7ea8d5a1e5b0a481ef0
- Referenced input paths: `.factory/initiatives/I0141/plan.md`, `.factory/initiatives/I0141/interview-study.md`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, completed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0141-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief; the worker owns its attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` on `claude` by its selection entry: `sonnet` medium.
- Checkpoint cadence or stopping point: failing tests, the guard, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0141-j002-a001`, integrated into `initiative/I0141`.
- Finite cumulative actor/correction-call and cost limits: one worker call for the implementation, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
