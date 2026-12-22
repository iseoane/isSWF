# Job brief

## Identity and authorization

- Job ID and brief revision: I0126 J002, r1
- Source issue or request: `.factory/initiatives/I0126/plan.md`, J002; proposal P2 of `.factory/retrospectives/2026-12-22-i0125.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of I0126 and the later "todo preaprobado".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0126-j002-a001` in its worktree only: no live model dispatches, and no package installs beyond the two locked ones of the worktree tool.
- Operation ownership: coordinator inline (an XS change: one earlier message in one tool, with its test and guide sentence); the coordinator also owns Git remote operations. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0126-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a tier run that cannot write its stamp says so before the first check starts, not only after the last one.
- Why this work is needed: a run on a dirty tree spends minutes on checks and only then says that it left no stamp.
- Size: XS, one earlier message in one tool, with its test.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-verify.mjs:407` `withheldStamp(dirty, stale)` gives the reason; it is called once at `:634`, after `mapLimit` has run the checks, and the stamp condition follows it. `:525` computes `dirty` before the checks. `:543` already sends a notice through `warn` before the checks.
  - `cliResult(argv, { warn })` lets a test see each warning when it is emitted.
  - Tests: `tests/isswf-verify-records.mjs`, from the comment "A run whose checks passed but that cannot vouch for the tree"; `tests/isswf-verify.mjs` and `tests/isswf-verify-stale.mjs` also run the tool.
  - Guides: `docs/en/operations.md:462` and `docs/es/operations.md:462`.
- Included paths or behavior:
  1. When a tier run asks for a stamp and a condition known before the checks withholds it, the tool warns on stderr before the first check starts, with the same reason as the final message. The dirty tree is the case that motivates it; an unreadable tree state and a stale manifest that `--allow-stale` lets through come from the same function and get the same warning.
  2. Both guides say it.
- Explicit exclusions: which checks run, the JSON result, the exit code, the final message and the stamp rules.
- Acceptance criteria:
  1. On a dirty tree the warning arrives before the first check runs, and the run still ends as it does today (exit 3, `stamp-withheld`).
  2. A clean tree, a `--no-stamp` run and an `--only` run give no such warning.
  3. The existing expectations of the verify tests do not change.
  4. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-verify-records.mjs .`
  - `node tests/isswf-verify.mjs .`
  - `node tests/isswf-verify-stale.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The job tier on the final commit, outside this list.
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-verify-records.mjs .`.
  - isswf-writing: one guide sentence for people, in both languages.
- Methodology considered:
  - isswf-writing: selected: the job changes both operations guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one XS job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the verify test has a cheap behavioral seam.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no budget or slowness of the tool itself.
  - isswf-observability: not selected: one existing warning, earlier.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tool.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. It names each gate-tamper flag of the diff with its conclusion.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 92266a9c7e2b8b24858f9a2d3074431772bf823a
- Referenced input paths: `.factory/initiatives/I0126/plan.md`, `.factory/retrospectives/2026-12-22-i0125.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001, integrated into `initiative/I0126`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0126-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0126/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the coordinator's session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0126-j002-a001`, integrated into `initiative/I0126`.
- Finite cumulative actor/correction-call and cost limits: no worker call; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
