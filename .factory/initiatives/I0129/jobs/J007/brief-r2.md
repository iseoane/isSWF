# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J007, r2
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J007, and issue #118.
- Trusted authorization reference: the plan Decisions of 2026-12-25 that add J007 and extend it with issue #118.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j007-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator implements this XS job itself and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for both rules, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0129-J007-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the director asks for the operator's attention only for questions without an answer, a turn that ended with its report keeps it, and a failed run says why.
- Why this work is needed: three of the five newest runs on the operator's machine said that they waited for the operator, and all three had been continued. A run that ended its work was shown as failed with the reason `result-success`. Its `result` event holds the cause in `errors`: Claude Code's automatic mode could not check some actions, so they did not run. Its report was lost for `status`, and `continue` refused the run (issue #118).
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map: line numbers are of `79b9e824`, file `tools/isswf-director-pane-core.mjs` unless another is named.
  - `claudeOutcome` (141) drops `errors`. `piOutcome` (166) already returns `errorMessage`, which `status` prints.
  - `readRun` (278) builds a pane's run, with `waiting` and `questions`, and does not read `resumedFrom`, which `tools/isswf-director.mjs` (295) writes in `run.json` of a continuation.
  - `readDirectorRuns` (360) reads the newest runs. A continuation is always newer than the run it continues, so it is in the same list.
  - `runLines` (486) draws the Pi widget and `runCard` (about 650) the Claude pane.
  - Tests: `tests/isswf-director.mjs`, `tests/isswf-initiatives-pi.mjs`, `hooks/register.test.tsx`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior:
  - A run named by `resumedFrom` of a listed run has no `waiting` and no `questions` in the panes.
  - A Claude Code turn is `finished` with `warning: actions-not-run` when its last `result` event has `subtype: success`, `is_error: true`, a text, and `errors` in which every entry carries the code `auto_mode_unchecked`. It keeps `result`, and `errorMessage` holds the recorded text, which names the tools.
  - Any other error result stays `failed`. It gives `errorMessage` when there are `errors`, and its text as `result` when it has one. The reason of `subtype: success` with an error is `result-error`, not `result-success`.
  - A live run keeps its `note` and gives the same `warning`.
- Explicit exclusions: the rules of `--follow-up` and `continue` do not change: they accept the run because it is `finished`. The panes do not print the error text, because it can name tools and is long. Pi's outcome does not change.

- Acceptance criteria:
  1. In both panes a continued run shows its end and no question count, and the newest run of the chain keeps its questions.
  2. `status` gives the event of issue #118 as `finished`, with its `result`, `warning: actions-not-run` and `errorMessage`, and `continue` accepts the run. It is never a plain `finished` without the warning.
  3. Every other error result stays `failed` and `continue` refuses it. Its text and its errors are readable in `status`, and no reason says `success`. A damaged `errors` field does not break the reading.
  4. Both panes show the warning in words, in English and, in the Claude Code pane, in Spanish, also beside the questions of the run.
  5. It works for a project of another kind, with a case in `tests/isswf-foreign-projects.mjs`.
  6. The guides in both languages agree with it, and the changelog has it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director.mjs .`
  - `node tests/isswf-initiatives-pi.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - `hooks/register.test.tsx` through its row of the job tier.

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new file is needed.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: `status` and both panes read the outcome from the one shared reader.
- Selected methods and required evidence:
  - isswf-tdd: one failing test commit before the code, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the corrections and asked for the issue (Decisions 2026-12-25).
  - researcher: not selected: the recorded events show the cause.
  - planner: not selected: one very small job.
  - design principles: not selected: no module boundary changes; the field already exists for Pi.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: two defects, with negative cases for the newest run of a chain and for other errors.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the existing fixtures make a cheap regression test.
  - isswf-e2e: not selected: the operator tries the pane.
  - isswf-security: not selected: the text is local data, cut and shown only by `status`, as Pi's already is.
  - isswf-performance: not selected: no file or process is read in addition.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 3. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for an open question that disappears for a failure that loses its reason, and for a real error shown as finished.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 79b9e82426b42417fcb65283c788916d3d2a01be
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map and the operator's captures of 2026-12-25.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. Pull request #115 is merged; this job goes in a second pull request of the initiative.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j007-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j007-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 2 review rounds and 1 correction cycle in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24 and 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
