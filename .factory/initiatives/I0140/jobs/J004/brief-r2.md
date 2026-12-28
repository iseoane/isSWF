# Job brief

## Identity and authorization

- Job ID and brief revision: I0140 J004, r2
- Source issue or request: `.factory/initiatives/I0140/plan.md`, J004 and P2, and the failed check "acpx dispatch launcher (windows-latest)" of pull request 137, run 52270187650.
- Trusted authorization reference: the plan Decisions 2026-12-28, "3 arréglalo ya", and the start of the initiative, which covers the corrections that its pull request needs.
- Request mode: started. This revision adds the reader of the initiatives pane, which the first test of r1 showed to have the same defect; nothing else changes.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0140-j004-a001` in its worktree. No change to `.factory/dispatch-selection.json`.
- Operation ownership: coordinator inline, because the change is three lines and their test. The coordinator owns Git remote operations, review and integration.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0140-J004-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes.

## Objective

- Observable outcome: a project whose approved model has brackets in its name, such as `opus[1m]`, creates its attempt and review records with the command and sees that model in the initiatives pane; the launch test passes on Windows.
- Why this work is needed: the selection file accepts any non-empty model and the launch passes it on, but `isswf-record-new create` answers `invalid-model`. The case that J002 added to `tests/isswf-dispatch.mjs` launches the stand-in of OpenCode, a POSIX script, which Windows cannot start; the older cases of that stand-in do not run there.
- Size: XS, two patterns and one condition of a test.
- Job kind: ordinary
- Indicative time: about 10 minutes.

## Scope and acceptance

- Impact map:
  - `tools/isswf-record-new.mjs:219`: the only check of the model of a record. The record writes the model between code marks, so a code mark, a space or a line end must stay refused.
  - `tools/isswf-models-core.mjs` and `tools/isswf-ledger-core.mjs`: they read the model back; both read any text inside code marks since J003.
  - `tools/isswf-snapshot-core.mjs:112`: `isModelToken` chooses the model that the pane and the status show; a name with brackets reads as `unknown`. It must keep refusing file names and other text between code marks.
  - `tests/isswf-record-new-create.mjs:255`: the refused model.
  - `tests/isswf-dispatch.mjs:2599`: the loop over the four hosts.
  - `CHANGELOG.md`: one line.
- Included paths or behavior: the files above, and the record of the miss in `.factory/initiatives/I0140/ci-misses.md`.
- Explicit exclusions: a stand-in of OpenCode for Windows; any other rule of the record command.
- Other projects: the rule names no model and is the same in every project.
- Acceptance criteria:
  1. `create` accepts `opus[1m]` for an attempt and for a review, the record holds it as given, and the snapshot of the pane reads it.
  2. `create` still refuses a model with a space, a code mark or a line end, an empty one and one of more than 100 characters.
  3. On Windows the loop runs for `claude`, `codex` and `pi`; elsewhere for the four hosts.
- Checks and expected evidence: all exit 0. The Windows result comes from the CI of the pull request.
  - `node tests/isswf-record-new-create.mjs .`
  - `node tests/initiative-snapshot.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 and 2 in the record test; criterion 3 by CI on Windows.
  - Build: no package change.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none; the pattern is used once.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing case of `opus[1m]` before the correction.
- Methodology considered:
  - isswf-writing: not selected: one line of the changelog.
  - isswf-interview: not selected: the operator accepted P2, which states the behavior (Decisions 2026-12-28).
  - researcher: not selected: both causes were read in the code and in the log.
  - planner: not selected: three lines.
  - design principles: not selected: no contract changes.
  - execution principles: not selected: no repeated operation.
  - verification principles: not selected: the test covers it.
  - isswf-debug: not selected: the log names the cause.
  - isswf-tdd: selected: a cheap test exists.
  - isswf-e2e: not selected: no user interface.
  - isswf-security: not selected: the model goes into a text file and into no command here.
  - isswf-performance: not selected: no speed requirement.
  - isswf-observability: not selected: no running system.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: the attempt's entry for the skill and the reference.

## Independent review

- Required: yes, combined: the change widens what a command accepts, and the author is the coordinator.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 27fa55bfaade782c3b15eadb2a8404388aa89158
- Referenced input paths: `.factory/initiatives/I0140/plan.md`
- Grounding or prior evidence: the paths above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002, completed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0140-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none: coordinator inline.
- Checkpoint cadence or stopping point: failing test, corrections, attempt record.
- Delivery destination: `origin`, branch `i0140-j004-a001`, integrated into `initiative/I0140`.
- Finite cumulative actor/correction-call and cost limits: 2 review rounds and 1 correction cycle; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
