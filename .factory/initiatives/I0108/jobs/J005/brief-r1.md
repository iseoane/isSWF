# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J005, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J005 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j005` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J005-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: The memory-use check reports a coordinator session that edited an initiative plan or job brief before its first Engram or Codegraph call, even when it called them later; a session that called each available tool before its first plan or brief edit is not reported; the existing "never called" note stays; observe mode is unchanged and enforce mode (Claude only, as today) blocks the stop once; the rule lives in `tools/isswf-memory-use-core.mjs` and both the Claude hook and the Pi extension use it; focused tests.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found that the check accepts a memory call made anywhere in the session, so a coordinator can write a plan or brief from memory and call Engram afterwards without any note; AGENTS.md asks for Engram and Codegraph at start, before planning.
- Objective (plan): The memory-use check requires the Engram or Codegraph call before the session's first plan or brief edit, not only somewhere in the session
- Size: S, memory-use hook ordering.

## Scope and acceptance

- Included: `tools/isswf-memory-use-core.mjs` (a plan or brief edit recognised from a call, the order of calls, a note naming the late tool), `callsFromTranscript` keeping the edited path of `Edit`, `Write`, `MultiEdit` and `NotebookEdit` calls, `tools/isswf-memory-use-claude-hook.mjs`, the memory part of `tools/isswf-compaction-pi-extension.mjs` (Pi `edit` and `write` calls, `path` input), `tests/isswf-memory-use.mjs`, `docs/en/operations.md` and `docs/es/operations.md` (the memory-use paragraphs), `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes.
- Explicit exclusions: other I0108 jobs; no change to `tools/isswf-memory-check-core.mjs` (availability), to the mode setting, to the child (`SubagentStop`) scope beyond what sharing the core function requires, or to Pi's observe-only limit; no attempt to recognise edits made through shell commands other than `node .../isswf-plan-edit.mjs` (state the limit in the docs).
- Acceptance criteria:
  1. A plan or brief edit is a file edit or write tool call whose path, in `/` or `\` form, ends in `<state>/initiatives/<ID>/plan.md` or `<state>/initiatives/<ID>/jobs/<ID>/brief-r<N>.md` with `<state>` `.factory` or `.isswf`, or a shell command that runs `isswf-plan-edit.mjs`.
  2. A coordinator session with an available tool first called after its first plan or brief edit gets one note that names the tool and says it was called only after the first plan or brief edit; in enforce mode the Claude hook blocks that stop once, as today.
  3. A session that called each available tool before its first plan or brief edit gets no note; a session without a plan or brief edit keeps today's rule (any call in the session counts); a tool never called keeps today's note.
  4. Pi's extension applies the same core rule to its own session's calls and stays in observe mode; the Claude child scope keeps its current behavior.
  5. Focused tests cover each case, both path forms (POSIX and Windows drive-letter), and Pi tool names; en/es docs describe the ordering rule and the shell-edit limit with the same meaning.
- Impact map (at base ed31dcff95fb5ba47f0a05a56ffeec68d348b552):
  - Consumers of the change: `tools/isswf-memory-use-claude-hook.mjs` (Stop and SubagentStop, registered in `hooks/hooks.json`), `tools/isswf-compaction-pi-extension.mjs` (`tool_call` and `agent_settled` handlers, about lines 52-78).
  - Existing guards and checks: `unusedMemoryTools`, `usedMemoryTools`, `callsFromTranscript`, `memoryUseNote`, `stopOutput`, `hookScope` in `tools/isswf-memory-use-core.mjs` (lines 13-76); the hook's once-per-session marker.
  - Reusable helpers and contracts: the `ENGRAM_TOOL`, `CODEGRAPH_TOOL` and `CODEGRAPH_COMMAND` patterns; the core has no Node imports and fails open.
  - Tests: `tests/isswf-memory-use.mjs` (the core, the Claude hook process and the Pi extension).
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: `tests/isswf-memory-use.mjs` covers the current rule; missing: ordering against plan or brief edits (this job).
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: one ordering rule in the core, used by both hosts; no second transcript parser.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; `docs/en/operations.md` memory-use paragraphs (about lines 204-207); Engram project `isswf`, search "memory use check".
- Checks and expected evidence: `node tests/isswf-memory-use.mjs .`, `node tests/coordinator-split.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change adds the ordering rule to an existing paragraph.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one core module and its two known callers.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: each case needs a negative control (a tool called first is not reported) and both hosts' paths need evidence.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each rule has a cheap local failing test through the core functions first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: the check is advisory or a single fail-open hold, not a trust boundary.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ed31dcff95fb5ba47f0a05a56ffeec68d348b552
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J008.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j005`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J005/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
