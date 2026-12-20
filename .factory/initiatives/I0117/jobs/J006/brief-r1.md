# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J006, r1
- Source issue or request: GitHub issue #90 (iseoane/isSWF); `.factory/initiatives/I0117/plan.md`, J006.
- Trusted authorization reference: the operator asked on 2026-12-20 to triage #90 and add it to I0117 ("haz triage … para que lo añadas a I0117"); the coordinator chose the issue's option 1, recorded in the I0117 plan Decisions, within the operator's start of I0117 ("Adelante") and the gate-tamper pre-approval ("Todos pre aprobados!").
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j006-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: the plan commit guard, on Claude Code and Pi, refuses a commit that records a plan whose `## Decisions` holds a retrospective answer in a form `isswf-status` does not read (a near-miss line), and the refusal prints the three canonical forms. The coordinator rewrites the line at once instead of finding the initiative in `retrospectivePending` later.
- Why this work is needed: issue #90 reports that `- Operator 2026-12-20: retrospective skipped at close ("1 no").` was committed without warning, because `RETROSPECTIVE_LINE` (`tools/isswf-plan-core.mjs:238`) needs the period right after "close" and the guard checks the line only when another initiative starts (`retrospectiveProblems`, `tools/isswf-plan-commit-guard-core.mjs:182`). `isswf-status` and the panes then showed the initiative as missing its retrospective line although the operator had answered.
- Size: S, one refusal in the plan commit guard, its tests and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-plan-core.mjs`: one exported reader beside `retrospectiveMissing` (around line 242) that returns the near-miss lines of a plan's `## Decisions`: a list item that names the retrospective together with "skipped" or "accepted" (case-insensitive), in the section `retrospectiveMissing` reads, only when `retrospectiveMissing` reports the plan (every job completed, no line `RETROSPECTIVE_LINE` matches, the initiative at or above `from`). A plan with a canonical line, or with a job not completed, has no near-miss lines, whatever else its Decisions say, so an open initiative's prose decisions are never refused. Keep `RETROSPECTIVE_LINE` as it is.
  - `tools/isswf-plan-commit-guard-core.mjs`, `checkPlanCommit` (around lines 415 to 620): for each plan the commit records (the loop that calls `retrospectiveProblems`, around line 536), read as the commit would record it, refuse when the reader returns lines. Honour `<state>/retrospective.json` as `retrospectiveProblems` does: an initiative numbered below `from` is not checked. The refusal names the initiative and each line, prints the three canonical forms with the note that any text goes after the form's closing period (for example `- Operator <date>: retrospective skipped at close. Answer: "1 no".`), and ends with the guard's usual process-rule sentence. Like the other checks, it fails open on a fault.
  - The existing `unrecorded` message cites "references/closing.md, step 6"; the retrospective line is in step 7 (`.agents/skills/isswf-coordinator/references/closing.md:21-25`). Correct the step number.
  - Pi: `tools/isswf-command-guard-pi-extension.mjs` calls the same `checkPlanCommit` (around line 124). Confirm from the code that the Pi path reports the new refusal, and state the evidence in the attempt; do not change the Pi extension unless it drops the message.
  - Docs:
    - `docs/en/operations.md` and `docs/es/operations.md`, the plan commit guard paragraph (around line 165): the new refusal, which plans it reads and the `from` setting.
    - `.agents/skills/isswf-coordinator/references/closing.md` step 7: one clause that text after the canonical form goes after its closing period, and that the guard refuses a near-miss line.
  - Tests: `tests/initiative-retrospective.mjs`, which already covers `retrospectiveMissing` and the start refusal.
- Explicit exclusions:
  - No command that writes the line (the issue's option 2).
  - No change to `RETROSPECTIVE_LINE`, `retrospectiveMissing`, `isswf-status` or the panes.
  - No check of plans the commit does not record.
- Acceptance criteria:
  1. `node tests/initiative-retrospective.mjs .` shows that the reader returns the issue's line (`- Operator 2026-12-20: retrospective skipped at close ("1 no").`), an `accepted` variant with text before the period and a date-first variant (`- 2026-12-20: Operator: retrospective skipped at close.`), and returns nothing for a plan with a canonical line, for the issue's line in a plan with a job not completed, for the canonical line followed by a note after its period, for a Decisions line that mentions the retrospective without "skipped" or "accepted", and for a plan with no `## Decisions`.
  2. The same test shows, through `checkPlanCommit` on a temporary repository, that a commit recording a plan with a near-miss line is refused with a message that names the line and the three canonical forms; that the same plan with a canonical line commits; that an initiative below `from` in `<state>/retrospective.json` is not refused; and that a commit not recording that plan is not refused.
  3. The step-number correction is in the start refusal's message, and the attempt states the Pi evidence.
  4. Both docs mirrors and `closing.md` state the rule; `node tooling/quality/check-docs.mjs` passes.
  5. Focused tests pass at the candidate. `node tools/check-quality.mjs` runs. Per the operator's decision of 2026-12-20, load-driven timeouts in tests the job does not touch are reported, not fixed, and the initiative pull request CI decides. If the test's budget in `tooling/quality/test-budgets.json` must grow, state the measured time.
- Impact map: at base 4f266fa5d9a801b194b4df10369a9be2a3a7e29e.
  - Consumers: every `git commit` the plan commit guard checks on Claude Code (`hooks/register.tsx`) and Pi (`tools/isswf-command-guard-pi-extension.mjs`); the coordinator's closing procedure.
  - Existing checks: `tests/initiative-retrospective.mjs`, `tests/isswf-plan-commit-guard.mjs`, `tests/isswf-plan-commit-guard-close.mjs`.
  - Reusable: `RETROSPECTIVE_LINE`, `retrospectiveFrom`, `isLevel2Heading`, `parsePlan`, the guard's per-plan loop and message assembly.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step.
- Checks and expected evidence:
  - `node tests/initiative-retrospective.mjs .`.
  - `node tests/isswf-plan-commit-guard.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time and any load-driven timeout.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new cases, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/initiative-retrospective.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per doc and one clause in `closing.md`.
  - isswf-interview: not selected: the issue states the case and the coordinator's choice is recorded.
  - researcher: not selected: the guard code is known.
  - planner: not selected: one refusal beside an existing one.
  - design principles: not selected: the canonical forms and their reader stay as they are.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tests must show what is not refused (canonical lines with notes, unrelated mentions, initiatives below `from`, plans the commit does not record).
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

- Required: yes. The plan commit guard is a guard path, so the gate-tamper rules flag it and the merge-risk floor puts Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4f266fa5d9a801b194b4df10369a9be2a3a7e29e
- Referenced input paths: `.factory/initiatives/I0117/plan.md`, `.agents/skills/isswf-coordinator/references/closing.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-plan-core.mjs:228-256`, `tools/isswf-plan-commit-guard-core.mjs:178-207,405-620`, `tools/isswf-command-guard-pi-extension.mjs:9,124`, `.agents/skills/isswf-coordinator/references/closing.md:21-25`, `tests/initiative-retrospective.mjs:1-155`, `docs/en/operations.md:24,165`, all read at the target base.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J005 (completed).
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j006-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J006/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j006-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: the operator's start of I0117 and the gate-tamper pre-approval (plan Decisions 2026-12-20).
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
