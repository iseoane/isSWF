# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J044, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J044 and Decisions of 2026-12-19 (operator chose "Añadir los 2 jobs").
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j044` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J044-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: `tools/isswf-worktree.mjs prepare`, given the initiative a job belongs to, refuses a `--base` that is not the current tip of that initiative's branch, with a named code that gives both SHAs, unless an explicit flag states why an older base is wanted; a base equal to the tip is accepted; nothing is created on a refusal.
- Why this work is needed: during I0108 (plan Decisions, 2026-12-19) job bases taken from a stale local initiative ref (`isswf-integrate` pushes the initiative branch without moving the local ref) needed rebases and extra review rounds; the comparison is mechanical from refs Git already has.
- Objective (plan): Preparing a job worktree from a base that is behind the initiative branch tip is refused, so a job never starts from a stale base
- Size: S, one refusal in worktree preparation.

## Scope and acceptance

- Included:
  - `tools/isswf-worktree.mjs` and `tools/isswf-worktree-core.mjs` (`prepareWorktree`, line 26): an optional `--initiative <id>` flag (for example `I0108`). When given, the tip is read without network access from `refs/remotes/origin/initiative/<id>` when it exists (that is where `isswf-integrate` pushes), else from `refs/heads/initiative/<id>`; when both exist and the local ref is not an ancestor of the remote-tracking ref or the reverse, use the remote-tracking ref and say so in the result. A resolved base different from the tip is refused (for example `base-not-initiative-tip`, giving base and tip SHAs and the ref read) before `git worktree add`; when neither ref exists, refuse with a distinct code (for example `initiative-branch-not-found`). An `--allow-base <reason>` flag (non-empty reason) accepts another base and reports the reason in the result. Without `--initiative` the behavior is unchanged. The command does not fetch; the guidance says to fetch first;
  - the success result reports the initiative ref and tip it compared against;
  - `.agents/skills/isswf-coordinator/references/dispatch.md` (line 41) and `.agents/roles/references/worktrees.md` (line 43): pass `--initiative` for an initiative job and fetch the initiative branch first; `docs/en/operations.md` and `docs/es/operations.md` (around line 397) with the same meaning;
  - `tests/isswf-worktree.mjs` (and `tests/worktree-location.mjs` only if its fixtures change), `tooling/quality/test-budgets.json` and `.factory/verification.json` if counts or covers change; `tests/isswf-command-guard.mjs` lines 296-297 only if the allowed command shapes must accept the new flags.
- Explicit exclusions: no network fetch by the tool; no change to `isswf-integrate`, dispatch or review preparation; no inference of the initiative from the branch name; other I0108 jobs.
- Acceptance criteria:
  1. With `--initiative`, a base equal to the initiative tip is accepted and the result names the ref and tip.
  2. A base behind (or otherwise different from) the tip is refused with the named code, both SHAs and the ref, and no branch or worktree is created.
  3. A missing initiative branch is refused with its own code.
  4. `--allow-base <reason>` accepts another base and reports the reason; an empty reason is a usage error.
  5. Without `--initiative`, behavior and output are unchanged.
  6. The remote-tracking ref wins over a stale local ref.
  7. Linux and Windows path forms keep working (the core's injected path module); focused tests without model calls; en/es docs match.
- Impact map (at base 8e943121107ef98395b9dec90d9fa7e925cc1f8d):
  - Consumers of the change: `prepareWorktree` in `tools/isswf-worktree-core.mjs` and its CLI `tools/isswf-worktree.mjs` (`REQUIRED`, `parseArgs`, `usage`); the coordinator dispatch reference and the worktrees reference that show the command; the command guard's allowed shapes (`tests/isswf-command-guard.mjs:296-297` and the guard code they test).
  - Existing guards and checks: the existing refusals (`path-exists`, `branch-exists`, `base-not-found`) run before anything is created; keep the new refusal in that group.
  - Reusable helpers and contracts: the core's `git` helper and `step`.
  - Tests: `tests/isswf-worktree.mjs`, `tests/worktree-location.mjs`, `tests/isswf-command-guard.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: `tests/isswf-worktree.mjs` covers the existing refusals; this job adds the new ones.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: none expected.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; Engram project `isswf`, search "isswf-integrate does not move the local initiative ref".
- Checks and expected evidence: `node tests/isswf-worktree.mjs .`, `node tests/worktree-location.mjs .`, `node tests/isswf-command-guard.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: coordinator and worktree references and en/es docs.
  - isswf-interview: not selected: the operator added this acceptance, recorded in the plan Decisions of 2026-12-19; the flag design follows from it.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: one refusal in one core.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the unchanged no-flag path and the nothing-created refusal are negative controls.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: each refusal has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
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
- Target codebase base (full Git SHA): 8e943121107ef98395b9dec90d9fa7e925cc1f8d
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J043 closed.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j044`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J044/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: the selection-file default (Sonnet medium, size S).
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
