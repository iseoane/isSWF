# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J006, r1
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J006; proposal P2 of `.factory/retrospectives/2026-12-21-i0120.md`.
- Trusted authorization reference: the I0121 start, and the plan Decisions of 2026-12-21, which quote the operator: "Todas las integraciones de 121 quedan aprobadas" and "Si puedes paralelizar adelante".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0121-j006-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0121-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001 to J004's code is not on `main`: confirm lines in the worktree).

## Objective

- Observable outcome: when a brief lists the job-tier verify command with its `<worktree>` placeholder, the `isswf.review-checks` block says whether a job-tier stamp covers the candidate, instead of `not-eligible`.
- Why this work is needed: reviewers read `not-eligible` as a missing check and spent findings on it, although the stamp store already holds the answer (I0120 retrospective P2).
- Size: S, one new row state across the selector, the preparation and the floors, with its tests and one documented paragraph.

## Scope and acceptance

- Impact map: read at the target base.
  - Selector: `tools/isswf-review-checks-core.mjs:10` (`SHELL_SYNTAX`), `:39` (`briefChecks`), `:54` (`commandArgv`), `:65-85` (`selectChecks`).
  - Consumers: `tools/isswf-review-prepare.mjs:294` (`namedChecks`, which builds `skipped`), `:404` (`stampWarning`), `:647` and `:684` (the caller and its warnings); `tools/isswf-handoff.mjs:171` (`stampState`), `:196` (`handoffFloors`); `tools/isswf-risk-floor-core.mjs:33` (`NEVER_RUNS`), `:89` (its use).
  - Tests: `tests/isswf-review-prepare.mjs:768-772` (other placeholders keep their skip), `:1348` (the job-tier command as `not-eligible`, to change), `:1805-1912` (stamp scenario); `tests/isswf-risk-floor.mjs:103-132`.
  - Reusable: `stampCoverage`, which `stampState` calls, is the only reader of the stamp store; do not write another.
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap in these files.
  - Tests: both the preparation and the floors have tests; the three stamp answers in the block have none.
  - Build: none; no new packaged file is expected.
  - Dead code: Knip in the job tier; export only what another module or test imports.
  - Duplicated logic: one stamp reader and one reason list; do not repeat the reason strings across modules when one can export them.
- Included paths or behavior:
  1. Recognize a brief-listed command that runs `isswf-verify` (`tools/isswf-verify.mjs`, with `/` or `\` separators) with `--tier job`, with or without a placeholder. It never runs from the review preparation.
  2. Its entry in the block stays in `skipped`, with one of three reasons: `job-tier-stamped`, `job-tier-not-stamped` or `job-tier-stamp-unreadable`, from the stamp store's answer for the candidate (`stamped`, `unstamped`, `unreadable`).
  3. The stamp answer in the row and in the `no-stamp` floor and warning is the same value: read it once per preparation and pass it on, or reuse `stampState` with that guarantee shown in the code.
  4. The new reasons add no `check-without-result` floor: the `no-stamp` floor alone reports a missing stamp.
  5. Update `docs/en/operations.md` and `docs/es/operations.md` where they describe the placeholder and the floors, and `.agents/hosts/bound-review-evidence.md` or `.agents/skills/isswf-handoff/SKILL.md` only where a statement becomes false. When a documented statement becomes false, add the old one to `tooling/quality/stale-statements.json`.
- Explicit exclusions: running the job tier from the preparation; the stamp store format; `latestAttempt` and the candidate attempt record (J007); every other placeholder command, which keeps `not-eligible`.
- Acceptance criteria:
  1. A brief that lists `isswf-verify` with `--tier job` and `<worktree>` yields `job-tier-stamped` for a stamped candidate and `job-tier-not-stamped` for an unstamped one; tests cover both, and the unreadable answer.
  2. Another placeholder command, another program and `isswf-verify` with another tier keep their present result.
  3. An unstamped candidate has exactly one Verification floor from the stamp (`no-stamp`) and none for the row; a stamped candidate has neither.
  4. The recognition works with Linux and Windows path separators, covered by a test of the selector.
  5. The guides in both languages state the new reasons.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-risk-floor.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/review-checks.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-review-checks-core.mjs tools/isswf-review-prepare.mjs tools/isswf-handoff.mjs tools/isswf-risk-floor-core.mjs tests/isswf-review-prepare.mjs tests/isswf-risk-floor.mjs`
  - `git diff --check`
  - The worker also runs the job tier on its final commit, outside this list, and records its exit code and wall-clock time.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit that fails on an assertion about the new reasons, then the GREEN commit, each pair in the attempt template form.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in existing guides.
  - isswf-interview: not selected: the plan states the outcome and the operator chose the job (Decisions 2026-12-21).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: selected: a new persisted reason in the checks block and one source for the stamp answer.
  - execution principles: not selected: no parallel ownership, retries or migrations inside the job.
  - verification principles: not selected: the cause is known and focused tests cover it.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: a cheap regression seam exists in both test files.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary, access or sensitive data changes.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one source for the stamp answer and the reasons; `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bca00d6b1f5f7a26b02a07e0e63e0c4d15a1ceaf
- Referenced input paths: `.factory/initiatives/I0121/plan.md`, `.factory/retrospectives/2026-12-21-i0120.md`, and the code, tests and guides in the impact map.
- Grounding or prior evidence: the lines in the impact map; `docs/en/operations.md:356` (documents `not-eligible` for the placeholder and the floors).
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed; the separator test covers it.

## Dependencies and ownership

- Dependencies: J004, integrated (a55e8c4d). J005 and J008 run at the same time and touch other files. J007 waits for this job, because both change `tools/isswf-review-prepare.mjs`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j006-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0121/jobs/J006/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0121-j006-a001`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
