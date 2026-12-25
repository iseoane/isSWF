# Job brief

## Identity and authorization

- Job ID and brief revision: I0130 J004, r1
- Source issue or request: `.factory/initiatives/I0130/plan.md`, J004, from the review V001 (F5) of I0129 J007.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0130-j004-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: coordinator inline, because the change is one recorded field, and it owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the field, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0130-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: when the operator answers a run's questions with `launch --follow-up`, that run stops asking for the operator in both director panes.
- Why this work is needed: only `continue` records `resumedFrom`. A run started with `--follow-up` records no link, so the run that asked is marked as waiting although its questions have an answer.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `launch` (`tools/isswf-director.mjs:312`): it reads the earlier run and passes no link to `startRun` (`:238`), which writes `resumedFrom` when it gets one.
  - `runState` (`tools/isswf-director.mjs:475`), used by `status`, `list`, the capacity count and the checks of `launch` and `continue`: it does not return `resumedFrom`.
  - `readRun` and `readDirectorRuns` (`tools/isswf-director-pane-core.mjs:297`, `:385`): they read the field for the Claude pane (`hooks/register.tsx`) and the Pi widget. No change is expected.
  - `continue-session-live` compares `sessionId`, not `resumedFrom`, so a follow-up does not enter it: it has a session of its own.
  - Text that quotes the behavior: `docs/en|es/projects.md`, `reference.md`, `installation.md`, `.agents/skills/isswf-director/references/handoff.md`, `CHANGELOG.md`.
  - Tests: `tests/isswf-director.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior:
  - `launch --follow-up` writes `resumedFrom` in `run.json` and prints it, also with `--dry-run`. It writes no `sessionId`.
  - `status` and `list` give `resumedFrom` for a run whose record has a valid run id there.
- Explicit exclusions: runs already recorded without the link stay as they are. A fresh `launch` records no link. The prompt and the refusals do not change.

- Acceptance criteria:
  1. A run started with `--follow-up` records `resumedFrom` with the id of the earlier run, on both hosts, and no `sessionId`. A fresh launch records neither.
  2. After it, the director's pane data marks only the later run as waiting, when that one asks too.
  3. `status` and `list` show `resumedFrom` for a follow-up and for a continuation, and not for another run.
  4. It works in a project of another kind, with a case in `tests/isswf-foreign-projects.mjs` that starts the follow-up with the real command function.
  5. The guides in both languages, the director skill and the changelog agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new file.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the field that `continue` writes is used again, with no second one.
- Selected methods and required evidence:
  - isswf-tdd: a failing test commit before the code, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the job and its acceptance (Decisions 2026-12-25).
  - researcher: not selected: the code answers every question.
  - planner: not selected: one field in one file.
  - design principles: not selected: it uses an existing field with its present meaning.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: a defect, with negative cases for a fresh launch.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: cheap tests exist for the command.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes; the id is checked before it is shown.
  - isswf-performance: not selected: no measured cost changes.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 4. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a run that shows the link and should not, and a reader of `resumedFrom` that takes it for a resumed session.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b366dbf7f4e5b6021737987001af8714959e6cb3
- Referenced input paths: `.factory/initiatives/I0130/plan.md`
- Grounding or prior evidence: review V001 (F5) of I0129 J007.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0130-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0130-j004-a001`, integrated into `initiative/I0130`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 2 review rounds and 1 correction cycle in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
