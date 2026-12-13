# Job brief

## Identity and authorization

- Job ID and brief revision: I0099 J002, r1
- Source issue or request: I0098 retrospective P2 (operator 2026-12-13, "Ok").
- Trusted authorization reference: operator initiative start `/isswf:isswf-coordinator I0099` (2026-12-13), recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; implementer: edits and commits on branch `i0099-j002` only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; no reserved path touched.
- Operation ownership: coordinator inline (XS, dispatch.md "Write a change yourself"); no worker launch. Coordinator owns Git remote, PR, CI and merge.
- Coordinator-assigned ID; do not reuse it: I0099-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `checkRecord` refuses a new attempt or review record whose `Job ID and attempt ID` / `Job ID and review ID` value names an initiative, job or record ID other than the ones in its path (`.../I<n>/jobs/J<n>/<A|V><nnn>.md`), with a named violation code.
- Why this work is needed: retrospective F2: an attempt record citing I0097/J001 was committed at I0098/jobs/J001/A001.md and only the coordinator noticed.
- Size: XS.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-record-check-core.mjs` (`checkRecord`, new-record branch), `tests/isswf-record-check.mjs` and its fixtures, the record-check documentation in `docs/en/operations.md` and `docs/es/operations.md` if it lists the codes.
- Explicit exclusions: records already on the base (`newRecord` not true) are not checked, so history stays valid; plan files unchanged.
- Acceptance criteria: plan J002 acceptance. The value written by `isswf-record-new` (`I0099/J001, A001`) passes at its own path; a value whose initiative, job or record ID differs from the path is refused; an ID the value does not name is not invented (a value without an initiative compares job and record ID only). Paths with `/` and `\` separators both work.
- Checks and expected evidence: `node tests/isswf-record-check.mjs .`, tests of callers that create records (`node tests/isswf-record-new.mjs .` if present), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`. Record wall-clock time of each.
- Selected methods and required evidence: TDD: a RED commit with the mismatch tests failing, then GREEN.
- Methodology considered: design principles not selected: one more violation in an existing check.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: reuses existing path parsing; one violation code. Spec: plan J002 acceptance; variants: matching record, wrong initiative, wrong job, wrong record ID, attempt and review labels, POSIX and Windows paths, a record already on the base. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5f7591392522be48b58b9ab8e493d6c821f566df
- Referenced input paths: `.factory/initiatives/I0099/plan.md`, `.factory/retrospectives/2026-12-13-i0098.md`
- Grounding or prior evidence: `checkRecord` at `tools/isswf-record-check-core.mjs:347`; new-record checks gated on `newRecord === true` at :351; `isswf-record-new` writes `${initiative}/${job}, ${id}` (`tools/isswf-record-new-core.mjs:33`, :53); test fixtures at `tests/isswf-record-check.mjs:43` use `J001 A001`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0099-j002`, branch `i0099-j002`.
- Coordinator owns the plan, this brief and the attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: coordinator session (claude-opus-5-5); no child launch for implementation.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0099-j002`.
- Finite cumulative actor/correction-call and cost limits: one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; push and PR by the coordinator.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
