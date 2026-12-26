# Job brief

## Identity and authorization

- Job ID and brief revision: I0132 J001, r1
- Source issue or request: `.factory/initiatives/I0132/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-26.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0132-j001-a001` in its worktree only.
- Operation ownership: coordinator inline, because the job is small and is text only; the coordinator also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0132-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a project records once how its application starts, and jobs that change its running behavior use that record. The operator reads in a few lines what deserves their attention, before the merge and at the close.
- Why this work is needed: passing tests do not prove that an application starts, and each session works the startup out again. The review records already grade risk and name limits, but nothing gathers them for the operator.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `.agents/skills/isswf-setup/SKILL.md:124`: the visual surfaces question, the model for a question asked once.
  - `.agents/skills/isswf-coordinator/references/brief.md:31`: the brief rule for visual surfaces, the model for the new one.
  - `.agents/roles/worker.md:37`: step 5, the checks of the worker. `:56` says that only the brief sets permissions, so the brief carries the recipe.
  - `.agents/roles/references/review.md:92`: how the reviewer assesses captures.
  - `.agents/skills/isswf-pr/references/pr-description.md:5`: the sections of a description. `.agents/skills/isswf-coordinator/references/closing.md:33`: step 7, the close report.
  - Consumers of these texts: `tests/skill-rules.mjs`, `tests/host-portability.mjs`, `tests/initiative-retrospective.mjs` and `tests/stale-statements.mjs`.
  - Guides: `docs/en/installation.md:245`, `docs/en/operations.md:29`, the same places in `docs/es/`, both glossaries and `CHANGELOG.md`.
- Included paths or behavior:
  - Setup asks once and records a `## Start recipe` section in `project-setup.md`: start command, what it needs, how to tell it is ready, one basic check, how to stop it, and platforms; or that it does not apply; or that the operator declined.
  - The brief of a job that changes the running application carries the recipe and requires its use. Without the section, the coordinator offers it once.
  - The worker runs only those commands and reports what it observed; the reviewer assesses that evidence.
  - One definition of the summary, in the pull request description reference, which the close report links.
  - `docs/en/future-actions.md` and its mirror gain the TLA+ pilot steps that the operator asked for on 2026-12-26.
- Explicit exclusions: no tool, guard, template field or persisted key; no change to `.agents/roles/references/feature-delivery.md` or `REVIEW.md`; no recipe for this repository, which has no application to start; no TLA+ model.
- Other projects: the texts name no language, command or path of this repository. No tool or guard changes, so `tests/isswf-foreign-projects.mjs` gains no case.

- Acceptance criteria:
  1. Setup asks once, writes only what the operator approves, never records a secret value, and does not start the application itself.
  2. In a project already set up without the section, the coordinator offers it once in one line, records the answer, and does not hold the job.
  3. A brief authorizes only the recorded commands, locally and with test data. A recipe with another external effect needs its own permission.
  4. The worker bounds its wait, stops what it started, reports a failed start as a failure and tries no other command.
  5. The reviewer does not start the application and reports missing evidence under Spec.
  6. The summary has the four points, links existing records, and is neither evidence nor acceptance. It is in the pull request and in the close report, and the merge does not wait for it.
  7. The guides in both languages agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/skill-rules.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/initiative-retrospective.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: no new test, because no behavior of code changes; the existing text tests cover links, anchors and pinned rules.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: each rule has one canonical place and the others link it.
- Selected methods and required evidence:
  - isswf-writing: agent instructions and human guides, each written for its reader; the attempt names both.
- Methodology considered:
  - isswf-writing: selected: skills, references and guides change.
  - isswf-interview: not selected: the operator settled the open points (Decisions 2026-12-26).
  - researcher: not selected: the article and the current texts were read in full.
  - planner: not selected: one small job.
  - design principles: not selected: no data shape or module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: not selected: no defect and no evidence beyond the text checks and the review.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: not selected: text only, with no honest failing test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the recipe adds no access; criterion 3 limits what a brief authorizes and the review checks it.
  - isswf-performance: not selected: nothing to measure.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for the selected skill.

## Independent review

- Required: yes, semantic: the change is methodology text, which no test judges.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a text that lets a repository file authorize a command, and for a rule that would hold a merge or ask the operator again.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 661b1de0c48eeb2cc2f347976635554eaba8382a
- Referenced input paths: `.factory/initiatives/I0132/plan.md`
- Grounding or prior evidence: the article and "Testing for coding agents" (https://addyo.substack.com/p/testing-for-coding-agents), read in full on 2026-12-26.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0132-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0132-j001-a001`, integrated into `initiative/I0132`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-26.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
