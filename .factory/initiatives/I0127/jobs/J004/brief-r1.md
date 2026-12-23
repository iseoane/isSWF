# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J004, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J004.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j004-a001` in its worktree only. The coordinator runs `npm audit`, which sends the package names and versions of the three public lockfiles to the npm registry; no package installs and no model dispatch.
- Operation ownership: the coordinator edits and commits on the job branch, because the audit reads the npm registry. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: CI fails when a locked dependency has a high or critical alert that nobody accepted, and every push to `main` has its identities checked, also a records-only one and one after a force push.
- Why this work is needed: Audit finding 3: nothing in CI audits the lockfiles, so the alerts that J003 fixed were found by hand. Identity finding: `Quality` ignores a records-only push, so three commits with an address outside the allowlist reached `main` unnoticed; and after a force push the job compares with a commit that the clone does not hold and fails without checking anything.
- Size: S, one checked script, two workflow files and two guides
- Indicative time: about 40 minutes, a guide and not a limit. Source: the size of the scripts beside it.

## Scope and acceptance

- Impact map: read at the target base.
  - `.github/workflows/quality.yml` holds the job `Identity guard`, one of the five checks that the ruleset of `main` requires. Its `push` trigger ignores `.factory/initiatives/**` and `.isswf/initiatives/**`, and its concurrency group cancels a run when another push arrives, so the range of a cancelled run is never checked.
  - `tools/check-identities.mjs` checks a revision range. The whole history does not pass it: early commits carry `.invalid` addresses, so a fallback cannot be the whole history.
  - `delegation/`, `tooling/host-tests/` and `tooling/quality/` are the three directories with a lockfile. Only `delegation/` reaches an installed project.
  - `.factory/verification.json` pins the SHA-256 of `quality.yml`, and `tests/verification-ci-coverage.mjs` reads the workflow. The release procedure starts `Quality` by hand.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: a new test for the audit, without network, and cases in the identity test that run the workflow step itself on real repositories.
  - Build: the new scripts are development-only and stay out of the package.
  - Dead code: Knip in the job tier.
  - Duplicated logic: the identity job moves, it is not copied.
- Included paths or behavior:
  1. `tooling/quality/audit-dependencies.mjs` runs `npm audit --json` on the three lockfiles, development dependencies included, and reads `tooling/quality/audit-exceptions.json`. An exception names the directory, the advisory, a reason and an expiry date.
  2. `quality.yml` runs it in a new job, `Dependency audit`, for the changes that run the heavy jobs.
  3. The job `Identity guard` moves, with its name, to `.github/workflows/identities.yml`, which runs on every pull request, on every push to `main` and `ci/**` with no path filter, and by hand, and never cancels a push run.
  4. A push whose previous commit is not in the clone: the job fetches that commit; when the remote no longer has it, it checks the commits that no release tag holds and says that it did.
  5. `docs/en/development.md` and its Spanish mirror.
- Explicit exclusions: the ruleset of `main`, the release procedure, `tools/check-identities.mjs` itself, a scheduled audit, and an audit of the dependencies of the projects that use isSWF.
- Acceptance criteria:
  1. A high or critical alert in any of the three directories fails unless an exception names its advisory and directory with a reason and a date that has not passed. Moderate and low alerts are printed and do not fail.
  2. A registry failure, an answer that is not an audit report, and a malformed exceptions file each fail with their own message and never count as a pass.
  3. A push that changes records only runs the identity guard. The five required check names stay the same and each one still reports on every pull request.
  4. After a force push the identity job checks a named range instead of failing on an unknown commit.
  5. The audit script stays out of the release package and no guard of an installed project calls it, so a foreign project sees no change. Shown by the package test.
- Checks and expected evidence: all exit 0.
  - `node tests/audit-dependencies.mjs .`
  - `node tests/check-identities.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/docs-only.mjs .`
  - `node tests/release-package.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/audit-dependencies.mjs .`.
  - isswf-writing: the development guide in both languages.
  - isswf-security: the attempt says who can add an exception, what a pull request can change about its own check, and what reaches the registry.
- Methodology considered:
  - isswf-writing: selected: the development guides change
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the audit decision has a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: the job adds a supply-chain check and moves an identity check
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a path on which the audit passes without a real answer from the registry, for a pull request that could change the checker that judges it, and for a required check that would stay pending. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the test runs the script with a stand-in `npm`, and the identity test runs the shell of the workflow step on real repositories. The rest of the workflow files runs only on the pull request of the initiative. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 52531ec5f297a23cb15963fd517cee6601953335
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J003, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The coordinator owns `.factory/initiatives/I0127/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none, the coordinator writes the change.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j004-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 0 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
