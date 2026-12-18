# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J038, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J038 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j038` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J038-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-debug.

## Objective

- Observable outcome: The cause of the intermittent `handoff-exists` failure (seen in J018, J034 and J035 runs, near the relaunch block that reuses one `--out` directory) is shown by a reproduction, and the test or the handoff write is fixed so that a repeated preparation does not collide; the fix keeps the refusal of a genuinely different handoff in an existing directory; the focused test passes in a loop of at least 20 runs, including under parallel load; en/es docs change only if behavior changes. Earlier fix f827c43e (I0104 J007 branch) is not on main: say whether it applies.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): `tests/isswf-review-prepare.mjs` no longer fails intermittently with `handoff-exists`
- Size: S, test fix.

## Scope and acceptance

- Included: `tests/isswf-review-prepare.mjs` and, only if the cause is in the tool, `tools/isswf-review-prepare.mjs` or `tools/isswf-handoff*.mjs`, with en/es docs if behavior changes.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. The cause of the intermittent `handoff-exists` failure (seen in J018, J034 and J035 runs, near the relaunch block that reuses one `--out` directory) is shown by a reproduction, and the test or the handoff write is fixed so that a repeated preparation does not collide; the fix keeps the refusal of a genuinely different handoff in an existing directory; the focused test passes in a loop of at least 20 runs, including under parallel load; en/es docs change only if behavior changes. Earlier fix f827c43e (I0104 J007 branch) is not on main: say whether it applies.
- Reading map (lines at the target base; confirm them before editing): `tests/isswf-review-prepare.mjs:527-534` (relaunch into the same `--out` directory `launchOut`); `tools/isswf-handoff.mjs` (the `handoff-exists` refusal); the review-checks block that records elapsed time; Engram project `isswf`, search "isswf-review-prepare test flake handoff-exists"; commit f827c43e (exists in this repository, on no branch: an earlier fix on the I0104 J007 branch).
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .` in a loop of 20 runs, and 20 runs with 4 in parallel; `node tests/isswf-handoff.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: trigger does not apply.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the fix must keep the refusal of a different handoff; loop and load runs prove the flake is gone.
  - isswf-debug: selected: intermittent failure with a suspected cause that needs a reproduction.
  - isswf-tdd: not selected: trigger does not apply.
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
- Target codebase base (full Git SHA): 6b7b7007a72bcd95768069ac87434f3e1b2011bc
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J034 (base is its reviewed head, which contains J037).
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j038`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J038/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
