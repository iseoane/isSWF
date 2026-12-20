# Job brief

## Identity and authorization

- Job ID and brief revision: I0119 J003, r1
- Source issue or request: `.factory/initiatives/I0119/plan.md`, J003; retrospective `.factory/retrospectives/2026-12-20-i0117-i0114.md`, proposal R3.
- Trusted authorization reference: the operator's "Ok 119" on 2026-12-20, recorded in the I0119 plan Decisions as the start of I0119, every job in plan order.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0119-j003-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch and integration into `initiative/I0119`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0119-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: a RED/GREEN replay of `isswf-review-prepare` whose test needs a locked install (`tooling/quality` or `tooling/host-tests` `node_modules`) runs in its scratch worktree, instead of ending as `infrastructure` with ENOENT. A replay at a commit whose lockfile differs from the project's is reported as an `infrastructure` outcome naming the lockfile difference, never linked. The scratch worktree is still removed on every path, and the shared installs are never deleted.
- Why this work is needed: I0119 J001's handoff replay ended `infrastructure`, because `tests/isswf-dispatch.mjs` could not find `tooling/host-tests/node_modules/acpx` in the scratch worktree. The coordinator had to replay RED and GREEN by hand with linked `node_modules`. `runAtCommit` (`tools/review-checks.mjs:174-208`) adds a bare detached worktree. The review worktree already shares the project's installs through `shareLockedInstalls` (`tools/isswf-review-deps-core.mjs`, called from `tools/isswf-review-prepare.mjs:109-114`), but the replay does not.
- Size: S, replay worktree dependencies and a test.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/review-checks.mjs`: `runCommitCheck` takes an optional install source (the project checkout that holds the installed `node_modules`). When it is given, `runAtCommit` shares the locked installs into the scratch worktree after `git worktree add` and before the command, with `shareLockedInstalls` from `tools/isswf-review-deps-core.mjs` (lockfile equality, junction on Windows, `info/exclude`).
    - A `review-deps-missing` or `review-deps-lock-differs` refusal does not throw out of the replay. The run is not started and the check carries an error the replay classifies as `infrastructure`, with a reason naming the refusal (for example `deps-lock-differs` and `deps-missing`).
    - Without the option, the behavior is unchanged: other callers and the named checks keep today's path.
  - Cleanup safety: before `git worktree remove --force` and before the `rm` fallback, remove each link the run created with an unlink of the link itself (`unlink`, or `rm` without recursion on the link). The installed copy in the project checkout must survive every path, including a faulted run and the fallback cleanup. A Windows junction must never be traversed by the recursive removal. State in the attempt how each removal path keeps the target.
  - `tools/isswf-review-checks-core.mjs` `classifyReplay`: map the new error to `{ outcome: 'infrastructure', reason }`. Adjust its doc comment.
  - `tools/isswf-review-prepare.mjs` `runReplays` (around line 263): pass the project checkout (`target.root`, the copy whose installs the review worktree already links) as the install source.
  - Tests, RED first:
    - `tests/review-checks.mjs` or `tests/isswf-review-prepare.mjs`, whichever is cheaper: a fixture commit with a `tooling/host-tests/package.json` and `package-lock.json`, and a test script that imports a package from `tooling/host-tests/node_modules`.
      - With the project's installed copy and an equal lockfile, the replay runs and passes.
      - With a differing lockfile, it is `infrastructure` with the lockfile reason, and nothing is linked.
      - After both, the scratch parent is gone and the project's `node_modules` still exists with its content.
    - Watch the spawn budget in `tooling/quality/test-budgets.json`: raise it only by the observed count and say so.
  - `docs/en/operations.md` and `docs/es/operations.md`, the `isswf-review-prepare` paragraph (line 354), where the replay's detached worktree is described: say that it shares the locked installs as the review worktree does, and that a differing lockfile is `infrastructure` with its reason. Mirror it in Spanish.
- Explicit exclusions:
  - No network install, no `npm ci` in the scratch worktree.
  - No change to `shareLockedInstalls`' refusal rules or to the review worktree path.
  - No change to the named checks that run at a commit, unless they share `runAtCommit` and need nothing more than the optional parameter left unset.
- Acceptance criteria:
  1. `node tests/review-checks.mjs .` and `node tests/isswf-review-prepare.mjs .` pass. The new assertion fails before the change (RED) and passes after it (GREEN).
  2. A differing lockfile gives an `infrastructure` outcome with its reason, not a link.
  3. The scratch worktree and its parent are removed on every path, and the shared installs survive. Shown by a test on the success path and the lockfile path. The fault path is argued in the attempt, if a test is too costly.
  4. Windows: `shareLockedInstalls` makes a junction there. State why the cleanup never recurses through it. Linux and Windows CI run the tests.
  5. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
- Impact map: at base 8a047324501d1883c218bc57aae20cdfa0b58dcf.
  - Consumers of the change: `runCommitCheck` in `tools/review-checks.mjs`, called only by `runReplays` in `tools/isswf-review-prepare.mjs`. `runAtCommit` is also reached by `runCheck` for a named check with a commit. `classifyReplay` in `tools/isswf-review-checks-core.mjs`.
  - Existing guards and checks: `tests/review-checks.mjs` (replay output hiding at 94 and 155-175), `tests/isswf-review-prepare.mjs` (replay outcomes, and `shareLockedInstalls` at 1882-1900), `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `shareLockedInstalls` and `LOCKED_INSTALLS` (`tools/isswf-worktree-core.mjs:6`), `recordError` codes `review-deps-missing` and `review-deps-lock-differs`, `hideDirectory` (output tails name `<replay-worktree>`).
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: replays are tested without locked installs. This job adds the shared-install and lockfile cases.
  - Build: no build step.
  - Dead code: Knip runs in CI. Add no new export unless a test needs it.
  - Duplicated logic: reuse `shareLockedInstalls`; do not copy its lockfile comparison.
- Checks and expected evidence:
  - `node tests/review-checks.mjs .`.
  - `node tests/isswf-review-prepare.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/review-checks.mjs tools/isswf-review-checks-core.mjs tools/isswf-review-prepare.mjs tests/review-checks.mjs tests/isswf-review-prepare.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/<file>.mjs .\`` for the file that holds the new assertion, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per language.
  - isswf-interview: not selected: the operator accepted R3 and started I0119 (Decisions 2026-12-20).
  - researcher: not selected: the ENOENT and its cause were observed in J001's handoff (Objective).
  - planner: not selected: one optional parameter and its cleanup.
  - design principles: not selected: the trigger does not apply; an existing helper is reused.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the shared installs must be shown to survive cleanup, not assumed.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: a cheap local regression on the replay.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: selected: a recursive removal near a link to the project's installs; confirm that no path deletes outside the scratch parent.
  - isswf-performance: not selected: linking is cheaper than the failure it replaces.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the survival assertion and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security and verification principles.

## Independent review

- Required: yes. `review-checks.mjs` and `isswf-review-prepare` are check tools, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 8a047324501d1883c218bc57aae20cdfa0b58dcf
- Referenced input paths: `.factory/initiatives/I0119/plan.md`, `.factory/retrospectives/2026-12-20-i0117-i0114.md`, `tools/review-checks.mjs`, `tools/isswf-review-checks-core.mjs`, `tools/isswf-review-deps-core.mjs`, `tools/isswf-review-prepare.mjs`, `tests/review-checks.mjs`, `tests/isswf-review-prepare.mjs`, `docs/en/operations.md`, `docs/es/operations.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0119/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - `tools/review-checks.mjs:174-222`, `tools/isswf-review-checks-core.mjs:127-139`, `tools/isswf-review-deps-core.mjs` and `tools/isswf-review-prepare.mjs:100-115` and `250-275`, read at `main` 5671cda9 (same code at the target base).
  - J001's handoff replay result (ENOENT on `tooling/host-tests/node_modules/acpx`), recorded in the I0119 plan J001 Evidence.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: whether Git for Windows' `worktree remove --force` follows a junction is not verified. The explicit unlink first makes it moot.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0119-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0119/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0119-j003-a001`, integrated into `initiative/I0119`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0119` with `isswf-integrate` and `--gate-tamper-approved` (operator approval, Decisions 2026-12-20) after a passing review.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
