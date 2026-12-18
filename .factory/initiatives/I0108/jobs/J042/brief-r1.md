# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J042, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J042 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j042` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J042-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: When the candidate needs `tooling/host-tests` dependencies (acpx) and the review worktree lacks them, `isswf-review-prepare` makes them available there without a network install (from the primary checkout's installed copy when its lockfile matches the candidate's) and without leaving the worktree dirty, or refuses with a named code that says what to install; a check that still fails for infrastructure is named in the handoff as not observed; Linux and Windows paths; focused tests; en/es docs.
- Why this work is needed: J009 and J011 needed extra review rounds on 2026-12-18 because `tests/isswf-dispatch.mjs` never ran in their review worktrees (acpx missing). The coordinator worked around it by hand: a symlink from the review worktree's `tooling/host-tests/node_modules` to the primary checkout's, after comparing the lockfiles, plus an entry in `.git/info/exclude`, because `.gitignore`'s `node_modules/` (trailing slash) does not match a symlink and the review checks refuse an unclean checkout.
- Objective (plan): A review handoff replays the checks that need the host-test dependencies, instead of reporting them as infrastructure failures
- Size: S, review preparation.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs` (the `--worktree` path), helpers it needs (reusing `tools/isswf-worktree-core.mjs` `LOCKED_INSTALLS` rather than a second list), `tools/review-checks.mjs` only if the handoff must name an infrastructure failure as not observed, their tests, `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that describe review preparation.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no network install and no change to `tools/isswf-worktree.mjs` behavior for job worktrees; no change to grants or authority.
- Acceptance criteria:
  1. With a review worktree that lacks `tooling/host-tests/node_modules`, `isswf-review-prepare prepare --worktree` makes the dependencies available when the primary checkout's installed copy has a lockfile identical to the candidate's, without a network install, and the worktree still counts as clean for the review checks; when they differ or the primary copy is missing, it refuses with a named code that says what to install (or, if the worker shows this is better, proceeds and names the affected checks as not observed). Whatever it adds is removed or ignored without editing tracked files.
  2. A check that still fails for infrastructure (for example a missing module) is named in the handoff as not observed rather than as a candidate failure.
  3. Linux and Windows: the link or copy works on both (a directory junction or copy where a symlink needs privileges on Windows), and paths are joined with the platform path module; tests cover both path forms where paths are parsed.
  4. Focused tests for each criterion; en/es docs updated.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-review-prepare.mjs` (the `--worktree` option and the `worktree-at-other-commit` refusal); `tools/review-checks.mjs:59-61` (`clean` counts untracked files, ignored files do not) and `:155-168` (`runReviewChecks`); `tools/isswf-worktree-core.mjs:5` (`LOCKED_INSTALLS`) and `:47-61` (the locked installs); `.gitignore:18` (`node_modules/`); `tests/isswf-review-prepare.mjs:266-278` (worktree cases); Engram project `isswf`, search "rev worktree deps host-tests symlink".
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/review-checks.mjs .`, `node tests/isswf-worktree.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change is a short behavior note in existing guides.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the change decides when a review check counts as observed.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: each criterion has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: no trust boundary changes; the linked copy is the operator's own installed tree.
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
- Target codebase base (full Git SHA): 5d440826d0b7da9b7c0ff07febe4511329b3a544
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J041.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j042`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J042/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
