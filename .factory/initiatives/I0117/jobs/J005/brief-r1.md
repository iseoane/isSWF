# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J005, r1
- Source issue or request: GitHub issue #86 (iseoane/isSWF), from agent-depot I0038; `.factory/initiatives/I0117/plan.md`, J005.
- Trusted authorization reference: the operator started I0117 on 2026-12-20 ("Adelante"), recorded in the I0117 plan Decisions; on the coordinator's recommendation the operator chose to add only the brief's input paths, not imported modules (Decisions, triage entry).
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j005-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch, records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: a bound reviewer, on Claude and Pi, can read with the `content` evidence tool each file the job brief lists in its `Referenced input paths` field (the field the issue calls "Inputs to read"). Those paths join the content allowlist after the changed paths, `REVIEW.md` and the brief, before the handoff's consumers, and only in the room left below the 64-path limit, so a long list never makes a bound review unbound.
- Why this work is needed: issue #86 reports 5 ledger frictions in agent-depot I0038 where reviewers got `content-path-not-allowed` for a research record and other files the brief listed as inputs, so they could not check claims that depended on them. Today the allowlist is the changed paths, `REVIEW.md`, the brief and the consumers (`tools/git-evidence-bindings.mjs:103-109`).
- Size: S, one allowlist source in the review bindings, its tests and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/git-evidence-bindings.mjs`, `reviewBindings` (around lines 103 to 115):
    - Read the brief the task names at the task's `checkpoint` (`checkReferences(task)` gives the path and the checkpoint) through the binding's own Git runner, from the repository the binding uses. A brief that cannot be read adds nothing and does not refuse the launch.
    - Take the backticked paths of its `Referenced input paths` field, the label as `.factory/templates/job-brief.md:50` writes it, on its own line or in nested bullets. Drop a trailing `:<line>` or `:<line>-<line>` suffix. Keep only values `contentPath` accepts and that name a file (a blob) at the base or the candidate; skip directories, missing paths and anything else without refusing.
    - Add them after the changed paths, `REVIEW.md` and the brief, and before the consumers, once each, only while the list is below `MAX_CONTENT_PATHS`. The changed paths still refuse with `content-paths-out-of-range` as today; the inputs and consumers never cause that refusal.
  - Pi uses the same bindings (`docs/en/operations.md:357`); confirm from the code that the Pi reviewer receives the same `paths`, and state the evidence in the attempt. Do not change the Pi launch.
  - Docs: `docs/en/operations.md` and `docs/es/operations.md`, the sentence on the content allowlist (around line 357): name the brief's referenced input paths, their order and the room rule.
  - Tests: in `tests/isswf-dispatch.mjs`, next to the consumers case (around lines 1733 to 1770).
- Explicit exclusions:
  - No modules imported by the changed files (operator decision: per-language parsing, and it would crowd the 64-path limit).
  - No other brief field (for example `Grounding or prior evidence`), no change to the limit, to the evidence tools or to the handoff envelope.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .` shows that a brief whose `Referenced input paths` lists two existing files (one with a `:12-30` suffix), one directory, one missing path and one malformed value gives an allowlist with exactly the two files, after the changed paths, `REVIEW.md` and the brief and before the consumers, once each.
  2. The same test shows that inputs and consumers together fill only the room under 64 and never cause `content-paths-out-of-range`, and that a brief with no such field, or one that cannot be read, gives today's allowlist.
  3. The attempt states the Pi evidence.
  4. Both docs mirrors name the new source; `node tooling/quality/check-docs.mjs` passes.
  5. Focused tests pass at the candidate. `node tools/check-quality.mjs` runs. Per the operator's decision of 2026-12-20, load-driven timeouts in tests the job does not touch are reported, not fixed, and the initiative pull request CI decides. If the test's budget in `tooling/quality/test-budgets.json` must grow, state the measured time.
- Impact map: at base ebef6ad0f1001f5d7bcf1b21842ee9907daf2975.
  - Consumers: every bound reviewer launch on Claude and Pi (`reviewBindings` in `tools/git-evidence-bindings.mjs`), the `content` evidence tool (`tools/git-evidence.mjs:288-292`).
  - Existing checks: `tests/isswf-dispatch.mjs:1700-1775`.
  - Reusable: `checkReferences`, `contentPath`, the binding's `run` helper, `MAX_CONTENT_PATHS`.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time and any load-driven timeout.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new cases, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-dispatch.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per language.
  - isswf-interview: not selected: the operator chose the source (Decisions 2026-12-20).
  - researcher: not selected: the binding code is known.
  - planner: not selected: one source added beside the consumers.
  - design principles: not selected: the allowlist keeps its shape and limit.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tests must show what is left out (directories, missing and malformed paths, the room rule), not only what is added.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the allowlist is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: selected: the change widens what a read-only reviewer can read, so the attempt states that only repository files the brief names at the checkpoint, at the review's two commits, become readable.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the negative cases above; `.agents/skills/isswf-security/SKILL.md` → the attempt's statement of what becomes readable.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security and verification principles.

## Independent review

- Required: yes. The change widens a read-only child's evidence access; `REVIEW.md` reserves changes to how a read grant is enforced for the operator's separate approval before integration.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ebef6ad0f1001f5d7bcf1b21842ee9907daf2975
- Referenced input paths: `.factory/initiatives/I0117/plan.md`, `.factory/templates/job-brief.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/git-evidence-bindings.mjs:20-130`, `tools/git-evidence.mjs:219-235,288-292`, `tools/isswf-dispatch-guard-core.mjs:165-198`, `.factory/templates/job-brief.md:50`, `tests/isswf-dispatch.mjs:1700-1775`, `docs/en/operations.md:357`, all read at the target base.
- Pending decisions: None for the work; the operator's separate integration approval is asked after the review.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J004 (completed).
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j005-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J005/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j005-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: the operator's separate approval of this evidence-access change, then the operator's start of I0117 and the gate-tamper pre-approval (plan Decisions 2026-12-20).
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
