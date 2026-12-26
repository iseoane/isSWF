# Job brief

## Identity and authorization

- Job ID and brief revision: I0134 J001, r2. It replaces r1 after V001; the review and correction budgets continue.
- Source issue or request: `.factory/initiatives/I0134/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-26.
- Request mode: started; correction after V001.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0134-j001-a001` in its worktree only.
- Operation ownership: coordinator inline, because the job is small; the coordinator also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0134-J001-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the note about Engram and Codegraph judges the order of calls correctly when a session edits its plan through a shell command.
- Why this work is needed: the pattern misses usual commands, so a late call gets no note, and it takes a test run or a syntax check for a plan edit, so a session gets a note, or one held stop in enforce mode, for an edit that never happened.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `tools/isswf-memory-use-core.mjs:9` and `:15`: the two patterns, used at `:64` and `:81`.
  - `tools/isswf-command-core.mjs:442`: `tokenize`, the reader of the guards; `:793`: `nodeScript`, which finds the script that `node` runs.
  - Consumers: `tools/isswf-memory-use-claude-hook.mjs` and `tools/isswf-compaction-pi-extension.mjs:6`, through `memoryUseGaps` and `isMemoryUseCall`.
  - `tools/factory-package.mjs:36` and `:58`: both modules are already packaged.
  - Tests: `tests/isswf-memory-use.mjs:94` and `:159`, the negative cases; `tests/isswf-command-guard.mjs` covers the reader.
  - Guides: `docs/en/session-reminders.md:58` and its Spanish mirror.
- Included paths or behavior:
  - A plan edit is a segment whose command is `node` and whose script is `isswf-plan-edit.mjs`, in any folder but `tests`, when `node` runs it.
  - A Codegraph call is a segment whose command is `codegraph`, with the suffixes accepted today.
  - The reader gives a caller that asks for it the quoted texts and the substitutions that it hides, and the Bash reading alone. Without that request it reads as before.
  - The guides state what is recognized and what is not.
- Explicit exclusions: no change to what the reader returns to the guards; no change to modes, notes or the edit tools; a script named only by a variable stays unrecognized and the guide says so.
- Other projects: the check reads commands and tool names, not this repository; the cases use paths of an installed isSWF.

- Acceptance criteria:
  1. `node` on a later line, behind an assignment, and with a quoted variable before the path is a plan edit.
  2. `node tests/isswf-plan-edit.mjs .`, `node --check tools/isswf-plan-edit.mjs`, `node other.mjs tools/isswf-plan-edit.mjs`, a quoted text and a heredoc body are not.
  3. The forms recognized today stay recognized, Windows paths included.
  4. A `codegraph` call on a later line counts, and one inside a quoted text does not.
  5. A quoted path that starts with a variable or a substitution, and a call in a substitution inside a double-quoted text, are read as calls (V001 F1 to F3).
  6. A failure of the reader never stops a session.
  7. The guides in both languages agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-memory-use.mjs .`
  - `node tests/isswf-compaction.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the listed tests exercise the module; each new behavior gets a failing case first.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the change reuses the existing reader or rule and adds no second one.
- Selected methods and required evidence:
  - isswf-tdd: a test-only RED commit that fails by assertion, then a GREEN commit: the missed and the wrongly accepted forms.
  - isswf-writing: the changed guide paragraphs in both languages and the changelog entry.
- Methodology considered:
  - isswf-writing: selected: a guide changes.
  - isswf-interview: not selected: the operator asked for these corrections (Decisions 2026-12-26).
  - researcher: not selected: the defect is reproduced.
  - planner: not selected: one small job.
  - design principles: not selected: no data shape or module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: not selected: the regression cases of isswf-tdd cover the defect.
  - isswf-debug: not selected: the cause is known: one pattern reads a whole command.
  - isswf-tdd: selected: a cheap local regression test exists for the module.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no access or sensitive data changes.
  - isswf-performance: not selected: nothing to measure beyond the existing process budgets.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for each selected skill.

## Independent review

- Required: yes, semantic: the tests cover the listed forms, and the review judges the ones that they do not.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for usual command forms that the new reading takes wrongly.
- Review round in this job, and prior review IDs with their candidate identities: V001, fail, candidate 18aa67899708ec407ddef89f6b376cc650ab98dd (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bab54cdb095928c71a2fca6f670d75b6c80fd959
- Referenced input paths: `.factory/initiatives/I0134/plan.md`
- Grounding or prior evidence: `.factory/initiatives/I0133/results-opus-low.md`
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0134-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0134-j001-a001`, integrated into `initiative/I0134`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total, of which one round and one cycle are used with this revision; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-26.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
