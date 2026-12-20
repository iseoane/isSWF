# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J004, r1
- Source issue or request: GitHub issue #85 (iseoane/isSWF), from agent-depot I0038; `.factory/initiatives/I0117/plan.md`, J004.
- Trusted authorization reference: the operator started I0117 on 2026-12-20 ("Adelante"), recorded in the I0117 plan Decisions; the operator chose option (b) of #85, a refusal at review preparation (Decisions, triage entry).
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j004-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: `isswf-review-prepare prepare` refuses, before it creates a worktree, a record or a handoff file, a candidate whose latest attempt declares a RED/GREEN pair the replay cannot run. The refusal names each such line, its reason and the replayable form, and says what the worker writes when its project cannot run a test that way. Replayable pairs and pairs of older attempts behave as today.
- Why this work is needed: issue #85 reports 6 reviews in agent-depot I0038 with `replay.pairs: []`. The workers recorded pairs such as `pnpm test:single tests/<file>.test.ts`, which the replay skipped as `not-eligible` or `not-in-brief`, so no one but the author saw RED fail, and the coordinator replayed two pairs by hand. A refusal at preparation sends the pair back while the worker's context is fresh.
- Size: S, one refusal in review-prepare, its tests, the attempt template clause and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-review-prepare.mjs`:
    - A new refusal, code `replay-pair-not-replayable`, checked next to `assertBriefChecks` (called around line 589, before `candidateWorktree` at line 593). It reads only the latest attempt of the job as the candidate holds it (`candidateAttempts`, around line 164, newest first). It classifies that attempt's pair lines with the same rules as `replayPlan` (around line 181), using the brief's checks at the checkpoint as the allowed set.
    - It refuses when a line of that attempt is `unreadable`, `not-in-brief` or `not-eligible`. A line that states `none: <reason>`, the form the attempt template and the record check accept (`NO_PAIR_REASON` in `tools/isswf-record-check-core.mjs`), is not a pair and is never refused. Commit faults (`commit-not-found`, `commit-not-in-candidate`, `red-not-ancestor-of-green`) and `replay-limit` stay skips, as today.
    - The refusal lists each refused line in `violations` with the attempt, the command or the line, and the reason. Its message names the replayable form (`RED <sha> GREEN <sha> \`node tests/<file>.mjs [plain arguments]\``, a command the brief lists under `Checks and expected evidence:`), and states that when the project's tests cannot run as `node tests/<file>.mjs`, the worker writes `none: <reason>` in the field and reports the RED and GREEN commits with their observed output in its Method application report, for the reviewer to judge.
    - `--replay skip` does not bypass the refusal: the pair line is a record defect whether or not the replay runs.
    - Reuse the existing classification; do not duplicate the eligibility rules.
  - `.factory/templates/attempt.md`, the `Required red/green commit pairs` label (around line 68): one clause that the command must be in the replayable form, and that a project whose tests cannot run that way writes `none: <reason>` and reports the commits in the Method application report.
  - Docs: `docs/en/operations.md` and `docs/es/operations.md`, the `isswf-review-prepare` paragraph (around line 354), beside `brief-no-checks`: the new refusal, what it reads, what it ignores and what it does with `--replay skip`.
  - `tests/isswf-review-prepare.mjs`: the refusal cases below. The existing replay test (around lines 1240 to 1345) puts a `not-in-brief` line and an `unreadable` line in the latest attempt A901. Move those lines to the older attempt A800, so that test still shows they are skipped with their reasons, and keep its other assertions.
- Explicit exclusions:
  - No change to which commands replay (`REPLAY_COMMAND`, `replayCommand`) or to the replay run itself.
  - No change to the record check (`tdd-pairs-missing` stays as it is).
  - No refusal for older attempts, for commit faults or for `replay-limit`.
- Acceptance criteria:
  1. `node tests/isswf-review-prepare.mjs .` shows refusals with `replay-pair-not-replayable` for a latest attempt with a `not-eligible` pair (a `pnpm test:single tests/x.test.ts` command the brief lists), a `not-in-brief` pair and an `unreadable` line. Each refusal creates no worktree, record or handoff file, and names the line and its reason.
  2. The same test shows that a latest attempt with replayable pairs, with a `none: <reason>` line, or with no pair field prepares as before. A non-replayable line in an older attempt is skipped with its reason, not refused. `--replay skip` still refuses.
  3. The message names the replayable form and the `none: <reason>` fallback.
  4. The template clause and both docs mirrors state the refusal; `node tooling/quality/check-docs.mjs` passes.
  5. Focused tests pass at the candidate. `node tools/check-quality.mjs` runs. Per the operator's decision of 2026-12-20, load-driven timeouts in tests the job does not touch are reported, not fixed, and the initiative pull request CI decides. If the test's budget in `tooling/quality/test-budgets.json` must grow, state the measured time.
- Impact map: at base 4074355a9fd858ff9d62db63e0564ba61fa9d807.
  - Consumers: every coordinator review preparation on Claude Code and Pi (`prepare` in `tools/isswf-review-prepare.mjs`); workers that read the attempt template.
  - Existing checks: `tests/isswf-review-prepare.mjs:190-210` (`brief-no-checks`), `1240-1345` (replay), `tests/isswf-record-check.mjs` for `tdd-pairs-missing`.
  - Reusable: `replayRequests`, `replayCommand`, `pairLines` (`tools/isswf-review-checks-core.mjs:87-125`), `briefChecks`, `candidateAttempts`, `replayPlan`, `recordError`.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`.
  - `node tests/isswf-record-check.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time and any load-driven timeout.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new refusal cases, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-review-prepare.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one paragraph addition per language and one template clause.
  - isswf-interview: not selected: the operator chose option (b) (Decisions 2026-12-20).
  - researcher: not selected: the replay code is known.
  - planner: not selected: one refusal beside an existing one.
  - design principles: not selected: the refusal reuses the existing classification and error shape.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tests must show what is not refused (older attempts, `none:`, commit faults), not only what is.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the refusal is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or grant changes.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the negative cases above.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd and verification principles.

## Independent review

- Required: yes. `.factory/templates/` is a template path, so the merge-risk floor puts Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4074355a9fd858ff9d62db63e0564ba61fa9d807
- Referenced input paths: `.factory/initiatives/I0117/plan.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-review-prepare.mjs:140-216,585-595`, `tools/isswf-review-checks-core.mjs:87-125`, `tools/isswf-record-check-core.mjs:266-284`, `.factory/templates/attempt.md:18,68`, `tests/isswf-review-prepare.mjs:190-210,1240-1345`, `docs/en/operations.md:354`, all read at the target base.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J003 (completed).
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j004-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: the operator's start of I0117 and the gate-tamper pre-approval (plan Decisions 2026-12-20).
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
