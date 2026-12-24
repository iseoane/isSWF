# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J002, r1
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-24 that start I0129.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j002-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator makes the change inline and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0129-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a retrospective starts from the measured waste of the runs, and a change that it proposes to a skill says what it replaces or removes.
- Why this work is needed: the command of J001 helps only when a procedure runs it. Procedures that only gain paragraphs become long, and every agent reads them.
- Size: S.
- Indicative time: about 15 minutes, a guide and not a limit: text in a procedure, a template and the guides.

## Scope and acceptance

- Impact map:
  - `.agents/roles/references/retrospective.md` holds the procedure. "Who analyzes" lists the commands that the coordinator runs and hands to the researcher. "Find useful changes" holds the rules for a proposal.
  - `.factory/templates/retrospective.md` has the sections "Methodology usage" and "Improvement proposals".
  - `.agents/skills/isswf-retrospective/SKILL.md` points to both and repeats little.
  - The attempt and review records name each run as `- Run: dispatch id=<id> dir=<record dir>`. The directory can be gone, because it is often temporary.
  - `docs/en/dispatch.md` and its Spanish mirror describe the command after J001.
- Quality inventory:
  - Lint: the documentation check covers the guides.
  - Tests: `tests/host-portability.mjs` reads the procedure text. No test reads the content of a proposal.
  - Build: the package contains the template and the reference already.
  - Dead code: none.
  - Duplicated logic: the procedure points to the guide for the output of the command and does not repeat it.
- Included paths or behavior: the procedure, the template, the skill only if it disagrees, the guides in both languages, `CHANGELOG.md`.
- Explicit exclusions: a check of a proposal's text; a new command or option; a change to existing retrospective records.
- Acceptance criteria:
  1. The procedure says that the coordinator runs the command of J001 over the record directories that the initiative's records name and that still exist, and gives the output to the researcher. When none exists, the record says so.
  2. The template has a place for the result, with the number of runs measured and the number of runs whose records are gone.
  3. A proposal that changes a skill, a profile or a guide says what it replaces or removes. One that only adds text says why nothing can go. The template asks for it.
  4. The procedure itself follows criterion 3: the attempt says what this change replaced or removed in it, or why nothing could go.
  5. The guides in both languages agree with the procedure. The changelog has one line.
  6. The text holds for a project of another kind: it names the tool with `<factory-root>/` and the state directory without assuming `.factory/`.
- Checks and expected evidence: all exit 0.
  - `node tests/host-portability.mjs .`
  - `node tests/initiative-retrospective.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - No test can judge these sentences. The retrospective of I0129 is the first use and shows whether the procedure works.

- Selected methods and required evidence:
  - isswf-writing: the text for agents is short and names the exact command; the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the whole change is text.
  - isswf-interview: not selected: the operator accepted the proposal with both rules (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: not selected: no contract or data shape changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: not selected: no defect, and the text has no mechanical acceptance.
  - isswf-debug: not selected: there is no defect.
  - isswf-tdd: not selected: a test of prose would only repeat it.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no budget.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: none beyond the selected skill.
- Required-resource consumption evidence: the attempt's entry for the worker profile and the selected skill.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e3dff1900f4dc7fdcc22951c72446ab91d39a85d
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the coordinator's session; no worker call.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j002-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
