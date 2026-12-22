# Job brief

## Identity and authorization

- Job ID and brief revision: I0126 J003, r1
- Source issue or request: `.factory/initiatives/I0126/plan.md`, J003; the failed manual Quality run 51065346871 on `e238fd5d7c24d1f77742f54925348a66e3b36f1b`.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's "arreglo y sacamos la PR (todo preaprobado)"; it covers `.github/workflows/quality.yml`.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0126-j003-a001` in its worktree only: no live model dispatches, and no package installs beyond the two locked ones of the worktree tool.
- Operation ownership: coordinator inline (an XS change: one workflow branch and one test assertion, prepared while diagnosing the failed run); the coordinator also owns Git remote operations. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; no optional skill.
- Coordinator-assigned ID; do not reuse it: I0126-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a Quality run started by hand on `main` passes and keeps the native packages.
- Why this work is needed: the release takes its packages from such a run, and the last one failed before building a publishable result.
- Size: XS, one workflow branch and one stale test assertion.

## Scope and acceptance

- Impact map: read at the failed run's commit.
  - `.github/workflows/quality.yml`, step "Check the commit, trailer and tag identities and the pull request opener": it has branches for a pull request, a new branch and a push. A `workflow_dispatch` event has no before and after commits, so the push branch received an empty range.
  - `tests/host-discovery.mjs:179`: expects four Claude agents. I0103 J007 (`0ce34231`) removed them from the plugin; the inventory of the built package says `Agents (0)`. Only manual runs execute this test, so no pull request showed it.
  - `.factory/verification.json` records the hash of `quality.yml` in `derivedFrom`; the commit guard requires both in one commit.
- Included paths or behavior:
  1. The identity step checks the built commit when the event is `workflow_dispatch`.
  2. `tests/host-discovery.mjs` requires that the installed plugin offers Claude no agent.
  3. The `derivedFrom` hash.
- Explicit exclusions: the pull request, new branch and push branches of the identity step, the other jobs of the workflow, the plugin contents, and identities of older commits (some fail today's rules and were accepted when they merged).
- Acceptance criteria:
  1. The identity step passes for a manual run whose commit has allowed identities, and still fails for one whose identity is not allowed.
  2. The other events run the same commands as before.
  3. `tests/host-discovery.mjs` passes against the built package on Linux and Windows, and fails if the plugin offers an agent or the inventory has no agent line.
  4. `.factory/verification.json` is not stale.
- Checks and expected evidence: all exit 0.
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/check-identities.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The job tier on the final commit, outside this list.
  - `tests/host-discovery.mjs` needs the native package that `tests/platform-package.mjs` builds, so it runs outside this list; Linux is run locally, and Windows by a manual Quality run on the initiative branch before the merge.
- Selected methods and required evidence:
  - verification principles: "Cause before patch": both causes shown by the failed run's log and a local reproduction; "Verify the exact candidate": the manual run on the initiative branch.
- Methodology considered:
  - isswf-writing: not selected: no guide changes; `docs/en/development.md` describes neither detail.
  - isswf-interview: not selected: the outcome is fixed by the failed run and the operator approved the fix (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the run's log and the target code.
  - planner: not selected: one XS job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: a defect that only a manual run shows.
  - isswf-debug: not selected: both causes are established.
  - isswf-tdd: not selected: the failing test already existed in the manual run; the workflow step has no unit seam.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the check that guards pull requests does not change; the review assesses the new branch.
  - isswf-performance: not selected: no slowness involved.
  - isswf-observability: not selected: no telemetry.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`, as selected above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the workflow branch and the test.
- Required-resource consumption evidence: the attempt's entry for the worker profile and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. It names each gate-tamper flag of the diff with its conclusion.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a1febf810696cdc7d43e6befa4fdbb4857ced0bb
- Referenced input paths: `.factory/initiatives/I0126/plan.md`, `.github/workflows/quality.yml`, `tests/host-discovery.mjs`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J002, integrated into `initiative/I0126`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0126-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0126/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the coordinator's session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0126-j003-a001`, integrated into `initiative/I0126`.
- Finite cumulative actor/correction-call and cost limits: no worker call; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
