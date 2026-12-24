# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J005, r1
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J005; proposals P1 and P2 of `.factory/retrospectives/2026-12-24-i0128.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-24 that add J005 and start the initiative.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j005-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for both behaviors, isswf-writing for the guide sentences.
- Coordinator-assigned ID; do not reuse it: I0129-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the methodology report counts a resource as missing only when the attempt says so of that resource, and a job that edits one budget measures only that script.
- Why this work is needed: in I0128 the report showed resources as missing that the attempts had read, because one sentence about another resource shared their line. A one-line budget edit made the job tier measure every test, and a script that the job had not touched failed on time.
- Size: S.
- Indicative time: about 10 minutes, a guide and not a limit. Source: the median of S jobs in the I0124 J002 brief, 10.2 minutes.

## Scope and acceptance

- Impact map: read at `8760aa7f`; J004 changed none of the four code and test files.
  - `tools/isswf-methodology-usage-core.mjs`: `consumptionSegments` (line 15) splits each line of the field on `;` only; `classify` (line 30) then gives the whole segment one status, and `missing` wins. `buildMethodologyUsage` is the only caller, behind `isswf-misses methodology`.
  - `tests/isswf-ledger.mjs` (lines 343-460): the fixture and the four tests of that report.
  - `tools/check-test-budgets.mjs`: `changedPaths` (line 41) finds the merge base and drops it; `everyBudgeted` (line 62) is true for any change of the budgets file; the header comment (lines 2-6) says the same.
  - `tests/check-test-budgets.mjs` (line 98): the case "A changed budget file re-measures every budgeted script".
  - `docs/en/development.md` and `docs/es/development.md` (line 65): the sentence that lists what makes the command measure every script.
  - `.factory/verification.json`: `test-budgets` is a job check on Linux and Windows. `check-quality`, an initiative check on Linux and part of CI, runs every test and applies every budget, so it still catches a stale budget of an untouched script. On Windows the job check becomes narrower and nothing else measures every budget there.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: both tools have a focused test, named above.
  - Build: not affected.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: reuse the merge base that `changedPaths` already finds.
- Included paths or behavior:
  - Split the consumption field also at the end of a sentence: `/;|(?<=\.)\s+/u` was tried on a copy and gave the expected counts.
  - When the budgets file changed, compare it with its version at the merge base and select the scripts whose entry is new or different, for the entries of either platform.
- Explicit exclusions: the budget rule, its tolerance and the 60 s limit; `--all`; the other statuses of `classify`; the attempt template; past records.

- Acceptance criteria:
  1. An attempt line that says one resource was read and, in another sentence, that a different one was not, counts the first as consumed and the second as missing. A path that ends in `.md` inside a sentence does not split it.
  2. A line that says a resource "was not read" still counts it as missing.
  3. `node tools/isswf-misses.mjs methodology --project . --initiative I0128` reports `missing: 0` for every resource. The attempt records the output before and after.
  4. With only the budgets file changed, the command measures exactly the scripts whose entry is new or different. A removed entry measures nothing by itself.
  5. It still measures every budgeted script when the base version of the file cannot be read or parsed, when the counting preload, the budget rule, the command or a file under `tests/support/` changed, and with `--all`.
  6. A changed test is still measured, with or without a changed budget.
  7. The header comment and both guides describe the new rule and say that `check-quality` measures every budget. The old statement is in `tooling/quality/stale-statements.json`, in both languages.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-ledger.mjs .`
  - `node tests/check-test-budgets.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-tdd: one failing test commit before the change for each of the two behaviors, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the operator accepted both proposals with their behavior (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: not selected: no contract or data shape changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: the job narrows what a check measures, so the fallbacks need proof.
  - isswf-debug: not selected: both causes are known.
  - isswf-tdd: selected: both behaviors have a cheap focused test.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: the gain is which scripts run, which criterion 4 checks directly.
  - isswf-observability: not selected: no instrumentation changes.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 4 to 6. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code and header comment.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The methodology report ships to other projects. Its test uses invented records that do not depend on this repository, which covers a project of another kind. The budget command is a tool of this repository only.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a budget that no check measures any more.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 47f7a9f9c188b2ff6ffa5c599328e6be53ba5a11
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J004, integrated first because both touch the development guides.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j005-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0129/jobs/J005/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j005-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
