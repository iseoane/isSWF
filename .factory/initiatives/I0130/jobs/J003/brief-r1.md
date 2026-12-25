# Job brief

## Identity and authorization

- Job ID and brief revision: I0130 J003, r1
- Source issue or request: `.factory/initiatives/I0130/plan.md`, J003, and issue #117.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0130-j003-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator implements this job itself, because it holds the change of J002 in the same files, and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the diff and the list, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0130-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the diff of a review holds no contents of binary files, and the handoff lists the binary files that changed.
- Why this work is needed: `diffCommandArguments` in `tools/isswf-handoff-core.mjs` passes `--binary`, so each changed image is written into the patch as encoded data that no reviewer can read. A few images pass the 192,000 bytes of the bound diff, and then the review runs without its evidence tools; more images refuse the handoff with `diff-too-large` (issue #117).
- Size: M.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `diffCommandArguments` (`tools/isswf-handoff-core.mjs:22`): the arguments. Its users are `verifyHandoff` in the same file and `diffArguments` (`tools/git-evidence.mjs:357`), which serves the bound `diff` tool, `reviewBindings` in `tools/git-evidence-bindings.mjs` and the main and delta diffs of `writeHandoff` (`tools/isswf-handoff.mjs`). One change moves all of them together.
  - `verifyHandoff`: a handoff that was prepared with the old arguments is refused, and the message says what to do.
  - `buildEnvelope` and `writeHandoff`: the new list.
  - `remergeDiffArguments`: no change, because it never had `--binary`.
  - Readers of the envelope: `handoffFiles` in `tools/isswf-dispatch-core.mjs` reads the paths of files the reviewer may open; the list names no such file. The reviewer reads the rest, with `.agents/roles/references/review.md`.
  - Tests: `tests/isswf-handoff.mjs` (applies the patch and compares the tree), `tests/git-evidence.mjs` (expects a binary patch), `tests/isswf-dispatch.mjs` and `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior:
  - `--binary` goes and `--full-index` stays, so the patch holds the full blob identity of each changed binary file and its digest still changes with the image.
  - `envelope.binaryFiles`, absent when there is none, holds `count` and `files`: for each binary file its path, its status (`added`, `changed` or `deleted`), its size in bytes and its blob. A deleted file gives the size and the blob at the base, and the others at the candidate. At most 200 files are listed, and `count` says how many there are.
  - Binary means what the diff itself says, with the attributes of the candidate. So a text file that the attributes mark as binary is in the list, and the reviewer is told that its text is not in the diff.
  - A prompt line says how many binary files changed.
  - The refusal of the old arguments says that the handoff must be prepared again.
- Explicit exclusions: the limits of the diff do not change. The snapshot of an uncommitted candidate in `review.md` keeps its binary diff, because another context rebuilds the files from it. The reviewer gets no new tool to look at an image.

- Acceptance criteria:
  1. A commit with a few lines of code and several images gives a patch without the contents of the images, and the size counts only the text. An image that alone passed a limit no longer does.
  2. The handoff lists each binary file that was added, changed or deleted, with its path, status, size and blob, also when the path has spaces or non-ASCII characters.
  3. Two candidates that differ only in one image have different diff digests.
  4. The guard refuses a handoff with the old arguments and says to prepare it again.
  5. It works in a project of another kind, with a case in `tests/isswf-foreign-projects.mjs`.
  6. The guides in both languages, the reviewer's guidance and the changelog have it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-handoff.mjs .`
  - `node tests/git-evidence.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the arguments keep one source.
- Selected methods and required evidence:
  - isswf-tdd: a failing test commit before the code, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the solution (Decisions 2026-12-25).
  - researcher: not selected: the behavior of Git is checked by the tests.
  - planner: not selected: one job with one owner for the arguments.
  - design principles: selected: a field is added to the handoff that the reviewer reads.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: a defect, with negative cases for an image that changes and for the old arguments.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the diff has cheap tests with real repositories.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the guard keeps comparing the same exact list of arguments, and no permission changes.
  - isswf-performance: not selected: two bounded Git reads for each handoff.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 4. `.agents/roles/references/design-principles.md`: the new field. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a change that reaches the candidate and that neither the diff nor the list shows, and for a place that still expects the contents of a binary file.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e31e098899d48a0b201bd7e1c413ff6a331c902e
- Referenced input paths: `.factory/initiatives/I0130/plan.md`
- Grounding or prior evidence: issue #117 has a measured example: one image of 60,000 bytes makes 81,744 of the 82,081 bytes of a patch.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0130-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0130-j003-a001`, integrated into `initiative/I0130`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
