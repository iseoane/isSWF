# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J013, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J013.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Corrections of the full audit", in which the operator approves this job and its changes to guard and integration code.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j013-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J013-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a job closes only when its own commits were merged with its records, and the integration and verification commands do not report as passed something that did not run or did not pass.
- Why this work is needed: The full audit (J011, A001) found that `isswf-integrate close` treats a job branch with no commits as merged: it marks the job completed, publishes that and removes the worktree with no attempt and no review (B-F1, blocking). It also found four ways in which an integration or a stamp says more than the evidence (B-F2, B-F3, B-F4, B-F5) and one in the stamp's identity (B-F8).
- Size: M, six corrections in the integration, flow, CI state and verify tools, each with its own seam
- Indicative time: about 60 minutes, a guide and not a limit. Source: J002 and J005 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-integrate.mjs:349-365`: `lifecycle` takes `merge-base --is-ancestor <head> <into>` as "merged" and then sets brief, attempt, review, coverage and CI to true without reading them. `:349` serves both flows: `into` is the initiative branch or the base branch. `close` repeats the ancestor test (about line 852) and hands over to `integrate`.
  - `tools/isswf-flow.mjs:344-347` computes the same fact and `nextStep` in `tools/isswf-flow-core.mjs:403` answers `integrate` for it.
  - `tools/isswf-integrate.mjs:906-917`: the preflight of `close` reads the reviews that name a gate-tamper flag at the job head; `integrate` reads them at `found.records` (about line 495), the base for an initiative-branch job. `mergeRiskOf`, a few lines below, already reads the branch and the base.
  - `tools/isswf-integrate.mjs:367-369`: a review counts because its file exists; its verdict is not read. `nextStep` reads the aggregate verdict of the last review, and `tools/isswf-merge-risk-core.mjs` reads the last review by number.
  - `tools/isswf-ci-state-core.mjs:41,54-59`: entries with one workflow and check name collapse to the latest by `startedAt`. That is right for a re-run and wrong for two different runs.
  - `tools/isswf-verify.mjs:95-135` (`parseVerification`) accepts any string in `covers` and `platforms`; `:425-460` writes the stamp for the commit read at the start.
  - `primary-not-on-base` in `tools/isswf-integrate.mjs` and `base-not-found` and `base-gives-no-stamp` in `tools/isswf-verify.mjs` do not name `isswf.baseBranch`, the key a project with another default branch needs.
  - Consumers: the coordinator's integration and closing references, `docs/en/integration.md`, `docs/en/verification.md` and their Spanish mirrors, and `tests/support/integrate-fixture.mjs`, which the integration tests share.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the integration, flow, CI state and verify tests exist; none has a job branch without commits.
  - Build: no packaged file is added.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: "is this job merged" is computed in three places and must become one.
- Included paths or behavior:
  1. One shared answer to "is this job merged" for `integrate`, `close`, `state` and `isswf-flow`. A head that is in the target's history only because the branch has no commits of its own is not merged: a head on the first-parent chain of the target is such a head, because the commands merge with a merge commit. A job is resumed as merged only when its brief, its attempt and its review (or its light evidence) exist where the lifecycle reads the records. Otherwise the commands refuse, change nothing, and name the reason and what is missing.
  2. The recovery stays: a job whose merge was pushed and whose close was interrupted still resumes, in both flows, also when its branch or worktree is already gone if that works today. A project that merged a job by hand with a fast-forward gets a refusal that says how to close it by hand.
  3. `close` and `integrate` accept the same reviews for a gate-tamper flag: the records that `close` will have published when it integrates, which are the branch's and the base's.
  4. `integrate` and `close` refuse a job whose last review has the aggregate verdict `fail`, with a named code. The last review is the highest number, as for the merge risk. An inconclusive or unknown verdict keeps today's behavior, because the operator may have accepted it.
  5. The CI state keeps the latest attempt of one run and counts each different run of the same head. Two runs differ when the run in their `detailsUrl` differs. A cancelled run that a later run of the same check replaced does not count. Entries without a run identity keep today's rule.
  6. `isswf-verify` refuses, as `verification-invalid` with the row and the right form in the message, a `covers` entry with a glob character, one that is not a project-relative path, and one without a trailing `/` that names a directory of the checkout; and a platform that `process.platform` cannot give. The path rule of `derivedFrom` exists; a trailing `/` is allowed here.
  7. `isswf-verify` writes no stamp, and says why, when HEAD at the end of the run is not the commit it started from.
  8. The refusals `primary-not-on-base`, `base-not-found` and `base-gives-no-stamp` name `git config isswf.baseBranch <branch>`.
  9. The guides in both languages, and the coordinator references that state the changed rules, say the new behavior. Add the changed statements to `tooling/quality/stale-statements.json`. Add `CHANGELOG.md` entries under "Unreleased" for what a user of a release notices.
- Explicit exclusions: the guards (J014), the first-use guides and the setup skill (J015), a pull request path for records without the grant, support for a project without CI, performance, `REVIEW.md`, `.agents/roles/references/feature-delivery.md` and the release procedure.
- Acceptance criteria:
  1. In a disposable repository, `close` and `integrate` on a job branch that points at the initiative branch tip, and on one that points at an older commit of it, refuse and leave the plan, the remotes, the branch and the worktree as they were. The same holds in the per-job flow. `isswf-flow` does not answer `integrate` for them.
  2. A merged job with its records and an interrupted close still resumes to `closed`, in both flows.
  3. With the naming review on the base only, on the branch only, and nowhere, `close` and `integrate` give the same answer about the gate-tamper flag.
  4. A job whose last review says `fail` is refused; one with an earlier `fail` and a later `pass` is integrated.
  5. Two different runs of one check, one failed and one passed, give `failure` in either order; a re-run of the failed one that passes gives `success`; a cancelled run replaced by a later passed one gives `success`.
  6. `covers` with `src/**`, with `src` for a directory, and a platform `ubuntu` are refused with a message that shows the right form; this repository's own `.factory/verification.json` and a row that names a file or a directory with `/` are accepted.
  7. A run during which HEAD moves writes no stamp.
  8. Each case holds in a project that is not this repository, with another state directory (`.isswf/`), and nothing depends on a Linux-only path or command.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-integrate.mjs .`
  - `node tests/isswf-integrate-refusals.mjs .`
  - `node tests/isswf-integrate-refusals-state.mjs .`
  - `node tests/isswf-integrate-refusals-ci.mjs .`
  - `node tests/isswf-integrate-recovery.mjs .`
  - `node tests/isswf-integrate-initiative.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tests/isswf-ci-state.mjs .`
  - `node tests/isswf-verify.mjs .`
  - `node tests/isswf-verify-records.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair for the empty branch, one for the CI state, one for the verify refusals and one for the review rules of the integration (the failed verdict and the gate-tamper source).
  - isswf-writing: the guides say each new rule once, in the page that holds the subject.
  - execution principles: the record states which interrupted closes still resume and how that was shown.
- Methodology considered:
  - isswf-writing: selected: the job changes the integration and verification guides
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: selected: an interrupted close must resume and an unmerged job must not
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: each correction has a cheap seam in an existing test
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: the audit judged the boundary (J011) and this job only makes refusals stricter
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pairs above. `.agents/roles/references/execution-principles.md`: the resumed close. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the shared rule for "merged".
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a merged job that can no longer be resumed, for a job without its own commits that still closes, for a legitimate project that the new refusals stop without a way out, and for the same rule stated in two different ways in the tools and the guides. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the four pairs and the existing integration tests; the review checks the two flows and the recovery. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 24d6b102261c3468c67b09d9eba7f62cb93d49c8
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J011, whose A001 holds the reproductions.
- Exclusive writable checkout or worktree: `i0127-j013-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J013/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j013-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
