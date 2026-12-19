# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J036, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J036 and Decisions of 2026-12-18 (operator: "quizaz podriamos crear un estdo pendiente de PR, y marcarlos en el panel tambien en otro color" and "en el panel los que esten en ready deberian aparecer colapsados ok?").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j036` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (Opus medium, size M, through the task's Override line) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J036-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: a job whose work has been reviewed and passed, and that is not yet merged, reads as `ready` (ready to integrate) everywhere the derived state is shown: `isswf-status`, the snapshot the initiatives pane reads, the initiatives pane (its own color, en/es label, folded to one line by default like a completed job) and the director (counted apart from in-progress work); nobody writes it into a plan by hand.
- Why this work is needed: the operator observed (plan Decisions, 2026-12-18) that reviewed jobs waiting for integration look like work in progress in the pane.
- Objective (plan): A job whose latest review passes and covers its branch head, and is not yet merged, shows as ready to integrate (derived from records, like `in-review`), in its own color, instead of looking like work in progress
- Size: M, derived state across the plan core, status, snapshot, pane and director (Opus medium: several surfaces with one shared rule).

## Scope and acceptance

- Included:
  - `tools/isswf-plan-core.mjs`: `deriveJobState` returns `ready` when the stored state is in progress, every attempt has a review (`reviews >= attempts`, the present `in-review` condition) and the latest review record's aggregate verdict is a pass; a failing or unknown latest verdict stays `in-review`. A ready job is not merged, so `nextJob` must still treat it as unfinished work (add it to `inFlightStates` or equivalent; state the choice). `ready` is never a value a plan edit writes (refused like `in-review`), and a plan that holds it by hand is refused or treated as `in-review`; state the choice and test it;
  - "covers its branch head" is read from records, with no Git call: a correction attempt after the last review makes `attempts > reviews`, so the job is back to `in-progress`; "not yet merged" is the plan state not being `completed` (`isswf-integrate` closes the job). State this mapping in the code comment and docs;
  - the latest review verdict reaches `deriveJobState` from both readers: `tools/isswf-snapshot-core.mjs` already parses verdicts (`parseVerdict`, lines 85-90); `tools/isswf-status.mjs` (line 149) counts files only and must read the latest V record's verdict with the same parser (move or share it; do not copy it). The snapshot core loads in runtimes without Node built-ins, so the shared parser stays import-free;
  - `tools/isswf-status.mjs` next-action table (line 22): a `ready` row naming what it waits for (integration, or operator approval where the plan records one);
  - `hooks/register.tsx`: the `ready` label in es and en, its own color distinct from in-progress, in-review and completed, and a ready job folded to one line by default like a completed job (unfolding it works as for completed jobs); `hooks/register.test.tsx` covers the label, color and fold;
  - `tools/isswf-director-pane-core.mjs` `STATUS_ORDER` (line 22) and the director counts list `ready` apart; the Pi initiatives view (`tests/isswf-initiatives-pi.mjs` and its tool) shows it if it lists states;
  - `GLOSSARY.md` and `GLOSSARY.es.md`: the term; `docs/en/installation.md` line 96 (job lines and derived states) and its Spanish mirror, plus `docs/en/operations.md`/`docs/es/operations.md` where derived states are described; the coordinator skill only where it lists the derived states (one clause).
- Explicit exclusions: no Git reads to derive the state; no new plan status value written by any tool; no change to `isswf-integrate`, the merge-risk gate or the integration gate; no change to the review record format; other I0108 jobs.
- Acceptance criteria:
  1. `deriveJobState` returns `ready` for a stored in-progress (or pending or legacy in-review) job with `reviews >= attempts` and a passing latest review; `in-review` with a failing or unknown latest verdict; `in-progress` once a later attempt exists; `blocked`, `awaiting-human` and `completed` unchanged.
  2. `isswf-status` and the snapshot report the same derived state for the same records (one test fixture read by both).
  3. A plan edit refuses to write `ready`; a hand-written `ready` in a plan follows the stated choice.
  4. The pane shows `ready` with its own color and es/en label, folded by default, and the director counts it apart.
  5. `nextJob` still treats a ready job as unfinished.
  6. GLOSSARY en/es and the docs name the state with the same meaning.
  7. Focused tests without model calls.
- Impact map (at base 322ae7cc0b14269fc6642f4245decb63bdeb3e6d):
  - Consumers of the change: `deriveJobState` callers `tools/isswf-snapshot-core.mjs:220` and `tools/isswf-status.mjs:149`; `inFlightStates` users (the Claude hook imports it); `nextJob`; `tools/isswf-plan-edit-core.mjs:43-47` (refuses `in-review`); `hooks/register.tsx` (labels at lines 85 and 135, the fold at 1117-1125 and 1305-1323, the open count at 529); `tools/isswf-director-pane-core.mjs:22,347`; `tools/isswf-projects*.mjs` counts.
  - Existing guards and checks: the transition table in `tools/isswf-plan-core.mjs:10-17`; `parseVerdict` in `tools/isswf-snapshot-core.mjs:85-90`.
  - Reusable helpers and contracts: `parseVerdict`, `inFlightStates`, the existing completed-job fold in the pane.
  - Tests: `tests/job-state.mjs`, `tests/initiative-snapshot.mjs`, `tests/isswf-plan-edit.mjs`, `tests/support/next-job.mjs`, `tests/initiative-next-action.mjs`, `tests/isswf-projects.mjs`, `tests/isswf-initiatives-pi.mjs`, `hooks/register.test.tsx` (run as `tooling/host-tests` documents), `tests/first-session.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: the derived states are covered in `tests/job-state.mjs`; this job adds `ready`.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: one verdict parser shared by status and snapshot.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "initiatives pane" and "in-review derived".
- Checks and expected evidence: `node tests/job-state.mjs .`, `node tests/initiative-snapshot.mjs .`, `node tests/isswf-plan-edit.mjs .`, `node tests/initiative-next-action.mjs .`, `node tests/isswf-projects.mjs .`, `node tests/isswf-initiatives-pi.mjs .`, `node tests/first-session.mjs .`, the pane test command from `docs/en/development.md` for `hooks/register.test.tsx`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: glossary, docs and pane labels in two languages.
  - isswf-interview: not selected: the operator gave the state, its color and the fold, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: the touched places are listed above.
  - design principles: not selected: one derived value through existing seams.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the failing-verdict and later-attempt cases are negative controls.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: `deriveJobState` and the readers have cheap local failing tests first.
  - isswf-e2e: not selected: the pane test renders the component; the operator tries the pane before the job closes.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: status reads one more small record per job; keep it bounded like the snapshot reads.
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
- Target codebase base (full Git SHA): 322ae7cc0b14269fc6642f4245decb63bdeb3e6d
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J019 closed.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j036`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J036/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: `opus` medium (size M), through the task's `Override: model=opus effort=medium` line.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
