# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J010, r1
- Source issue or request: operator 2026-12-12, CI shows a failed identities check on every pull request.
- Trusted authorization reference: operator conversation 2026-12-12, "si porque veo que es reiterativo lo de CI!" (approval to add the job to the started initiative), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; edits and commits on branch `i0094-j010` only. Coordinator: read-only GitHub API queries for diagnosis, push, PR to `main`, CI, merge after a passing review and green CI on the exact head. No change to repository or account settings without asking the operator.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; `.github/workflows/` is in scope for this job only.
- Operation ownership: coordinator diagnoses and owns Git remote, PR, CI and merge; worker owns implementation commits and its attempt record.
- Profile path and applicable skills: `.agents/roles/worker.md`; `isswf-debug`.
- Coordinator-assigned ID; do not reuse it: I0094-J010-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: `.github/workflows/identities-pr.yml` starts on a pull request and completes its job instead of ending in `startup_failure` with no jobs.
- Why this work is needed: every run since I0092 ends in `startup_failure` (latest run 49015019444, event `pull_request_target`, 0 jobs), so every PR shows a red check that hides real failures.
- Size: S.

## Scope and acceptance

- Included paths or behavior: `.github/workflows/identities-pr.yml`, `tools/check-identities.mjs` and its test if the cause is there, and `docs/en/development.md` / `docs/es/development.md` if the documented behavior changes.
- Explicit exclusions: no repository or account setting change without the operator; the workflow keeps running only the base revision and never checks out pull request code.
- Acceptance criteria: plan J010 acceptance: a new pull request shows the identities job completed (success for an allowed login); the cause is recorded in the attempt record.
- Checks and expected evidence: `node tests/check-identities.mjs .` if it exists; `node tooling/quality/check-docs.mjs`; `git diff --check`; the identities run on this job's own PR. Record wall-clock time of each.
- Selected methods and required evidence: isswf-debug: reproduce (run list), hypothesis, causal evidence.
- Methodology considered: isswf-tdd not selected: workflow behavior is verified by the real run.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: `pull_request_target` safety kept (no PR code checked out or run). Spec: plan J010 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3b228145a025e9bbda0eac0663e666e1894503d0
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: Actions permissions allow all actions; the failing runs report zero jobs and no referenced workflows; Engram observation "identities-pr.yml never starts".
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j010`, branch `i0094-j010`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator diagnoses; implementation by the worker on its `pi` selection through `tools/isswf-pi-launch.mjs`, or by the coordinator if the fix is trivial.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j010`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
