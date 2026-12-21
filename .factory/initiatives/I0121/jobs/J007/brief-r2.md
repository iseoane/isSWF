# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J007, r2
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J007; proposal P3 of `.factory/retrospectives/2026-12-21-i0120.md`.
- Trusted authorization reference: the I0121 start, and the plan Decisions of 2026-12-21, which quote the operator: "Todas las integraciones de 121 quedan aprobadas" and "Si puedes paralelizar adelante".
- Request mode: started; correction cycle 1 of 2, attempt A003. V001 passed the r1 scope, and the job is merged into `initiative/I0121`. The initiative pull request #96 then failed CI only on windows-latest: run 50905216606 at f539067d9e42599d5b68708f22d7374aafcbc052, `node tests/isswf-dispatch.mjs .`, `opencode-version-unreadable` with `spawn ...\fake opencode bin\opencode ENOENT` at `tests/isswf-dispatch.mjs:2608`. The defect comes from J004, which is closed. J007 is the open last job, so it carries the correction, as I0108 J046 did for its CI-only misses; no job is added.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0121-j007-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0121`.
- Operation ownership: the coordinator makes the A003 correction inline on the same branch, with no worker call, and owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0121-J007-r2
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001 to J004's code is not on `main`: confirm lines in the worktree).

## Objective

- Observable outcome: `isswf-review-prepare` takes the attempt under review from the candidate, and refuses a candidate that lacks the job's latest attempt record instead of preparing a handoff.
- Why this work is needed: I0120 J005 V001 failed because the candidate did not hold the attempt record; the preparation said nothing, and a review round and a correction cycle were lost (I0120 retrospective P3).
- Size: S, one refusal and one change of source in one tool, with its tests and one documented paragraph.

## Scope and acceptance

- Impact map: read at 62a3efe0f1054a8b0186da5a1f19c4d476ecf657, the J006 candidate this job starts from.
  - Source of the attempt: `tools/isswf-review-prepare.mjs:470` (`latestAttempt`, reads the working directory) and `:482` (`assertRecordedChecks`, reads the record text from disk); callers at `:647-648`; `:587` (`Attempt under review:` in the reviewer task, an absolute path in the project checkout).
  - Reusable: `candidateAttempts` (`:168`, the candidate's records, newest first), already used by the replay plan (`:370`) and `assertReplayablePairs` (`:234`); `recordNames` (`tools/isswf-record-new.mjs:62`), which already gives the record names of the working directory, the index, `HEAD` and every branch. `:629` calls it for the prior reviews.
  - Same fact elsewhere: `tools/isswf-handoff.mjs:216` (`candidateAttempt`) reads the candidate already; it does not change.
  - Tests: `tests/isswf-review-prepare.mjs:131-142` (round refusals with an uncommitted `A100`), `:247` (an uncommitted valid `A001` passes), `:978-1040` (`A900`, recorded checks), `:1273-1363` (an attempt edit outside the candidate), `:1466-1540` (`A950`), `:1935` (job-tier scenario), `:2028` (visual surfaces).
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap in these files.
  - Tests: recorded checks and replay pairs have tests; nothing covers a candidate without the latest record.
  - Build: none.
  - Dead code: Knip in the job tier; remove `latestAttempt` if nothing uses it.
  - Duplicated logic: do not add another reader of attempt records.
- Included paths or behavior:
  1. The attempt under review and the text its reported checks are read from come from the candidate.
  2. Refusal `candidate-without-attempt` when the latest attempt ID known to the job (from `recordNames`) is newer than the candidate's latest, or the candidate has none. The error names the missing record in `field`, the candidate in `expected`, and a `detail` that says what to do: commit the record on the job branch and prepare that commit. It runs before any handoff file, worktree or review record is created.
  3. A job with no attempt record anywhere still prepares, with `Attempt under review: none`.
  4. The reviewer task names the attempt so that it can be found in the candidate: the record's path in the repository and the candidate commit, not only a path in the project checkout.
  5. Tests that relied on an uncommitted attempt record change to commit it, without weakening what they assert. Raise the spawn budget only to a measured value, with the reason in the commit.
  6. State the refusal and the source in `docs/en/operations.md` and `docs/es/operations.md`, where they list the preparation's refusals.
  7. r2: in `tests/isswf-dispatch.mjs`, the three OpenCode launch cases J004 left without a platform condition do not run on native Windows, like the other cases that start the POSIX stand-in `opencode`: the bound reviewer, the handoff paths with `*` and `?` (names Windows does not allow) and the over-limit unbound reviewer.
  8. r2: record the CI-only miss in `.factory/initiatives/I0121/ci-misses.md`.
- Explicit exclusions: checking a candidate-only record with the record check (`rejectedRecords` keeps reading the project's files); comparing the project's copy of a record with the candidate's; the coverage and integration gates; `tools/isswf-handoff.mjs`.
- Acceptance criteria:
  1. A candidate without the job's latest attempt record is refused with `candidate-without-attempt`, both when it has no attempt and when it has only an older one, and nothing is written; tests cover both.
  2. A candidate that holds the latest record prepares, also when the record is not in the project's working directory; a records-only commit on top of the reviewed code prepares and keeps the `recorded-checks-other-code` rule.
  3. An uncommitted edit of a record in the working directory does not change which attempt or which reported checks are judged.
  4. A job with no attempt record prepares as before.
  5. The guides in both languages state the refusal.
  6. r2: `node tests/isswf-dispatch.mjs .` passes on windows-latest and on Linux, and every assertion of the three cases still runs on Linux.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/review-checks.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-review-prepare.mjs tests/isswf-review-prepare.mjs`
  - `git diff --check`
  - r2: `node tests/isswf-dispatch.mjs .`, on Linux locally and on windows-latest in CI
  - r2: `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tests/isswf-dispatch.mjs`
  - The worker also runs the job tier on its final commit, outside this list, and records its exit code and wall-clock time.
- Selected methods and required evidence: isswf-tdd for the r1 scope, done in A001 and A002. r2 changes only which platform runs three test cases: the failing Windows CI run is its RED and a green Windows run its GREEN, which the local replay cannot run.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in existing guides.
  - isswf-interview: not selected: the plan states the outcome and the operator chose the job (Decisions 2026-12-21).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: selected: one source, the candidate, for the attempt under review.
  - execution principles: not selected: no parallel ownership, retries or migrations inside the job.
  - verification principles: not selected: the cause is known and focused tests cover it.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: a cheap regression seam exists in the preparation test.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary, access or sensitive data changes.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → the candidate as the one source of the attempt under review; `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 2, a delta round from V001's candidate. Prior: V001 (round 1, base 87b67f99a8ca73bdaaf5e7c65888c933aad22fdc, candidate 85768bbfcc0594877ab9ece79352e9144d56e7ad, pass).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 983ba37aed386f943b825ae1f5dc4ba77eda43f9
- Referenced input paths: `.factory/initiatives/I0121/plan.md`, `.factory/retrospectives/2026-12-21-i0120.md`, and the code, tests and guides in the impact map.
- Grounding or prior evidence: the lines in the impact map, read at 62a3efe0f1054a8b0186da5a1f19c4d476ecf657 (J006); `docs/en/operations.md:356` (the preparation's refusals).
- Pending decisions: None.
- Context gaps, when relevant: no native Windows machine runs these tests locally; windows-latest in CI is the evidence. The OpenCode launch itself stays unobserved on native Windows until I0115 J003.

## Dependencies and ownership

- Dependencies: J006, integrated into `initiative/I0121` before the start. No other job runs at the same time.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j007-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief, A002 and A003. The worker owned `.factory/initiatives/I0121/jobs/J007/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0121-j007-a001`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: the one worker call is used (A001); 3 review rounds and 2 correction cycles in total, of which one round (V001) is used and this is the first cycle; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
