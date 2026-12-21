# Job brief

## Identity and authorization

- Job ID and brief revision: I0122 J001, r1
- Source issue or request: `.factory/initiatives/I0122/plan.md`, J001; proposal P1 of `.factory/retrospectives/2026-12-21-i0121.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-21, which quote the operator's start of I0122 with everything approved.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0122-j001-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0122`.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0122-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (query it with `projectPath` `/home/iseoane/Work/isSWF`).

## Objective

- Observable outcome: the RED/GREEN replay of `isswf-review-prepare` runs when the review worktree holds an install of the lockfile that the replayed commit has, also when the project checkout's lockfile differs.
- Why this work is needed: an initiative that changes a lock loses its replay. In I0121, 9 reviewed rounds had every pair at `deps-lock-differs` and five jobs needed a replay by hand.
- Size: S, one source selection in the install sharing and its refusal texts, with tests and one documented paragraph.

## Scope and acceptance

- Impact map: read at the target base.
  - Source passed today: `tools/isswf-review-prepare.mjs:390` (`installSource: target.root`, always), used at `:251-272` (`runReplays`).
  - Runner: `tools/review-checks.mjs`, `runAtCommit` (links the installs, keeps only the refusal's code through `SHARE_REFUSALS`, drops its `detail`) and `runCommitCheck`, its only exported caller.
  - Sharing: `tools/isswf-review-deps-core.mjs`: `requireShareable`, `checkLockedInstalls`, `shareLockedInstalls`. `candidateWorktree` (`tools/isswf-review-prepare.mjs:92-117`) calls the last two with the project checkout as the source.
  - Outcome reader: `classifyReplay` in `tools/isswf-review-checks-core.mjs:155-166`.
  - Tests: `tests/review-checks.mjs:255-318` (replay with an install source), `tests/isswf-review-prepare.mjs:1644-1732` (worktree dependencies, all with `--replay skip`) and `:1290-1641` (replay).
  - Guides: `docs/en/operations.md:356` and `docs/es/operations.md:356` ("links the project checkout's locked installs in as the review worktree does; a lockfile the project's copy does not match").
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap in these files.
  - Tests: both layers have tests; no test has a review worktree with its own install and a project checkout with another lock.
  - Build: none; no new packaged file is expected.
  - Dead code: Knip in the job tier; export only what another module or test imports.
  - Duplicated logic: keep one comparison of an install with a lockfile; do not add a second one in the preparation.
- Included paths or behavior:
  1. The replay gets an ordered list of install sources: the review worktree, when there is one, then the project checkout. For each replayed commit and each locked install, it links the first source whose installed copy matches the lockfile of that commit. The RED and the GREEN can therefore use different sources, for example when the lock changed between them.
  2. A review worktree's `node_modules` that is only a link to the project's install counts as the project's install: compare it with the project's lockfile, not with the worktree's.
  3. When no source matches, the refusal stays (`deps-lock-differs`, or `deps-missing` when no source has the install) and nothing is linked. The replay side carries a `detail` text for the reader.
  4. The texts name a checkout where `npm ci` helps. Replay with a review worktree whose lock is the commit's: that worktree. Replay without a worktree: prepare with `--worktree` and an install there. A commit whose lock neither checkout has: say that no install of these checkouts serves it. `checkLockedInstalls` for a worktree that does not exist yet: today it names a directory that is not there; give the `git worktree add --detach <path> <candidate>` step before the `npm ci`. No text names the temporary replay worktree, because the checks block must keep the same bytes in a repeated preparation.
  5. Update both operations guides, and any comment or `.agents` text that becomes false. Add each replaced statement to `tooling/quality/stale-statements.json`.
- Explicit exclusions: running `npm ci` from the tool; a check that an install really has the packages of the lockfile beside it (the named checks already trust the review worktree's `node_modules`, and this job keeps that trust); the source of the review worktree's own links, which stays the project checkout; the warning about skipped checks (J002).
- Acceptance criteria:
  1. With a review worktree at the candidate that has its own install, and a project checkout with another lockfile, the preparation replays its pair and reports `assertion-failure` for the RED and `passed` for the GREEN. A test runs the real preparation for this case.
  2. A pair whose RED has the project's lockfile and whose GREEN has the candidate's uses the matching source for each side.
  3. With no matching source the side is `infrastructure` with `deps-lock-differs` or `deps-missing`, its command does not run, nothing is linked, and its `detail` follows point 4.
  4. A worktree whose `node_modules` links to the project's install, with a project lockfile that differs from the commit's, is refused.
  5. The replay without a worktree and the current sharing into a review worktree keep their results. Two preparations of the same candidate still write the same checks bytes.
  6. The tests run on Linux and Windows (directory junctions on Windows, no symlink privilege needed).
- Checks and expected evidence:
  - `node tests/review-checks.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-review-deps-core.mjs tools/review-checks.mjs tools/isswf-review-checks-core.mjs tools/isswf-review-prepare.mjs tests/review-checks.mjs tests/isswf-review-prepare.mjs`
  - `git diff --check`
  - The worker also runs the job tier on its final commit, outside this list, and records its exit code and wall-clock time. If the spawn budget of a test in `tooling/quality/test-budgets.json` is exceeded, raise it to the measured need and say so.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit that fails on an assertion about the source selection, then the GREEN commit, each pair in the attempt template form.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in existing guides.
  - isswf-interview: not selected: the plan states the outcome and the operator accepted it (Decisions 2026-12-21).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one job with its impact map in this brief.
  - design principles: selected: the install source changes from one checkout to an ordered list.
  - execution principles: not selected: no parallel ownership, retries or migrations inside the job.
  - verification principles: not selected: the cause is known and focused tests cover it.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: a cheap regression seam exists in both test files.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: both sources are checkouts the coordinator already names and trusts.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one owner for the source selection; `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The new tests cover each acceptance criterion; the review judges the source selection and the texts.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0e00d2b7f6886b9b7bbe6532476640143c5c45e5
- Referenced input paths: `.factory/initiatives/I0122/plan.md`, `.factory/retrospectives/2026-12-21-i0121.md`, and the code, tests and guides in the impact map.
- Grounding or prior evidence: the lines in the impact map.
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed locally; CI runs both test files there.

## Dependencies and ownership

- Dependencies: none. J002 waits for this job, because both change `tools/isswf-review-prepare.mjs`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0122-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0122/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry of `claude` in the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0122-j001-a001`, integrated into `initiative/I0122`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: the worker commits on its branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
