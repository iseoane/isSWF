# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J002, r1
- Source issue or request: GitHub issue #87 (iseoane/isSWF), from agent-depot I0038; `.factory/initiatives/I0117/plan.md`, J002.
- Trusted authorization reference: the operator started I0117 on 2026-12-20 ("Adelante"), recorded in the I0117 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j002-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout and its index predates the running engine, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: when a check fails, its retained output names the first failing test even when that line is far from the end of the output. The review-checks block (`tools/review-checks.mjs`) and `isswf-verify` results (`tools/isswf-verify.mjs`) each keep, per output stream, the first line that carries a failure marker, next to the existing tail.
- Why this work is needed: issue #87 reports a failed job-tier check in the coordinator's checks block whose kept stdout tail (2048 bytes, `tools/review-checks.mjs:15`) did not include the failing test, so the reviewer could only mark the round inconclusive and the coordinator reran the suite. `isswf-verify` keeps only the last 4096 bytes (`tools/isswf-verify.mjs:15`, `182`), and its JSON output nests each check's tail, so the review-checks tail of a verify run usually shows only the last check.
- Size: S, one shared line scanner in two producers, tests and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - A failure line is the first line of a stream that contains one of these markers: `not ok ` (TAP, `node --test`), `FAILED ` (`tools/check-quality.mjs:356`), `✖ ` (the Node spec reporter), `AssertionError` or `ERR_ASSERTION`. Match anywhere in the line, so the line `isswf-verify` prints for a nested check that carries one is found too. Keep it to at most 512 bytes, cut on a character boundary.
  - `tools/review-checks.mjs`: the stream accumulator `tail(limit)` (around lines 87 to 98) also finds the first failure line while the stream is read, including a line split across chunks, and `result()` returns it as `firstFailure` (a string, or `null` when no line matches). Keep memory bounded: never hold more than one partial line of at most a fixed size. The worktree-name replacement (`hideDirectory`, around lines 150 to 162) applies to `firstFailure` too, so a repeated run writes the same bytes.
  - `tools/isswf-verify.mjs`: each check result gains `stdoutFirstFailure` and `stderrFirstFailure` next to `stdoutTail` and `stderrTail` (around lines 253, 276 to 277 and 604), found over the whole captured buffer with the same scanner. Results without output keep `null`.
  - Put the scanner in one place both files import, with no Node-only dependency if it lives in a module the hooks load (check the import graph).
  - Docs: `docs/en/operations.md` and `docs/es/operations.md`: the isswf-verify result fields (around line 425) and the review-checks block description (around line 354) name the new fields in one sentence each.
- Explicit exclusions:
  - No change to `DEFAULT_TAIL_BYTES`, `TAIL_BYTES`, the outcome rules (`classifyReplay`, `notObservedReason` in `tools/isswf-review-checks-core.mjs`) or the stamp format.
  - No parsing of test reporter formats beyond the marker list.
- Acceptance criteria:
  1. `node tests/review-checks.mjs .` shows a failing check whose `not ok` line is followed by more than `tailBytes` of output keeps that line in `stdout.firstFailure` while the tail does not hold it; a passing check has `firstFailure: null`; a marker line split across two chunks is found; a line over 512 bytes is cut.
  2. `node tests/isswf-verify.mjs .` shows the same for a failed verify check (`stdoutFirstFailure`), and a passed one has `null`.
  3. Both docs mirrors name the fields; `node tooling/quality/check-docs.mjs` passes.
  4. Focused tests pass at the candidate. `node tools/check-quality.mjs` runs; per the operator's decision of 2026-12-20, load-driven timeouts in tests the job does not touch are reported, not fixed, and the initiative pull request CI decides.
- Impact map: at base 66ade5769f44641916c058a3f2b6baec98241ce3.
  - Consumers: `tools/isswf-review-prepare.mjs:30,233,272,312` (writes the review-checks block into the handoff), `tools/isswf-review-checks-core.mjs:124-145` (reads `stderr.tail`), the reviewer reading the block; `isswf-verify` results read by `tools/isswf-verify.mjs` callers and `tests/isswf-verify-records.mjs`.
  - Existing checks: `tests/review-checks.mjs`, `tests/isswf-verify.mjs`, `tests/isswf-review-prepare.mjs` (byte-stable block on a repeated preparation).
  - Reusable: `tail` and `hideDirectory` in `tools/review-checks.mjs`; `tail` in `tools/isswf-verify.mjs:182`.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step; one shared scanner instead of two copies.
- Checks and expected evidence:
  - `node tests/review-checks.mjs .`, `node tests/isswf-verify.mjs .` and `node tests/isswf-review-prepare.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time and any load-driven timeout.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new cases, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/review-checks.mjs .\`` (and a second pair for `node tests/isswf-verify.mjs .` when its cases are separate), and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per field in each language.
  - isswf-interview: not selected: the issue states the outcome and the operator accepted it (Decisions 2026-12-20).
  - researcher: not selected: the code paths are known.
  - planner: not selected: two producers of one small field.
  - design principles: selected: the review-checks block and verify results gain fields other tools and reviewers read.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the RED cases reproduce the issue's lost line, and the byte-stable repeated block must hold.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the scanner is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or access changes.
  - isswf-performance: not selected: the scan is linear in output already read.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → where the scanner lives and the field shape; `.agents/roles/references/verification-principles.md` → the RED cases and the repeated-block check.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, design principles and verification principles.

## Independent review

- Required: yes. `tools/review-checks.mjs` and `tools/isswf-verify.mjs` are check tools, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 66ade5769f44641916c058a3f2b6baec98241ce3
- Referenced input paths: `.factory/initiatives/I0117/plan.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/review-checks.mjs:15,87-115,153-177,206-212`, `tools/isswf-verify.mjs:15,182,240-285,604`, `tools/check-quality.mjs:356`, `docs/en/operations.md:354,425`, all read at the target base.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001 (completed).
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j002-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: covered by the operator's start of I0117 and the gate-tamper pre-approval for every job (plan Decisions 2026-12-20).
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
