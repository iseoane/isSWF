# Job brief

## Identity and authorization

- Job ID and brief revision: I0122 J002, r1
- Source issue or request: `.factory/initiatives/I0122/plan.md`, J002; proposal P2 of `.factory/retrospectives/2026-12-21-i0121.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-21, which quote the operator's start of I0122 with everything approved.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0122-j002-a001` in its worktree only: no package installs or live model dispatches.
- Operation ownership: coordinator inline (an XS change of one warning and its texts); the coordinator also owns Git remote operations. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0122-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a preparation whose brief checks were all skipped for the checkout warns the coordinator also when no `--worktree` was given, and tells them to use one.
- Why this work is needed: without `--worktree` the checks are skipped silently, and the reviewer then rests on the worker's reports without a notice.
- Size: XS, one condition with its text, two assertions and the sentences that describe it.

## Scope and acceptance

- Impact map: read at the target base.
  - Code: `checkoutWarning` in `tools/isswf-review-prepare.mjs`, which returns nothing unless `checkout?.reused`; its one caller puts the text in `warnings` and on stderr.
  - Tests: `tests/isswf-review-prepare.mjs`: the assertion that a project checkout without `--worktree` gives no warning, the reused-worktree warning, and the `ahead` case (`checkout-not-at-candidate`).
  - Texts: `docs/en/operations.md` and `docs/es/operations.md`, the `isswf-review-prepare` paragraph; `.agents/skills/isswf-handoff/SKILL.md`, which says that a checkout that is not clean at the candidate is refused with `checks-checkout-not-at-candidate` or `checks-checkout-not-clean`, while the tool skips the checks.
- Quality inventory:
  - Lint: oxlint in the job tier; no known gap in this file.
  - Tests: the warning has a test for the reused worktree and one that pins its absence without `--worktree`.
  - Build: none.
  - Dead code: Knip in the job tier; no new export.
  - Duplicated logic: one warning function for both cases.
- Included paths or behavior:
  1. `checkoutWarning` also covers a preparation without `--worktree`: it names the project checkout, the number of skipped checks, the reason and the dirty paths, and tells the coordinator to prepare again with `--worktree <path>`. The reused-worktree text stays.
  2. The assertion that expects no warning changes, and the `ahead` case gets one.
  3. Both guides describe the new case, and the handoff skill describes the skip and the warning instead of a refusal. Both guides also say that the lockfiles are compared byte for byte, while the code ignores line-ending differences: correct that phrase. Add each replaced statement to `tooling/quality/stale-statements.json`.
- Explicit exclusions: refusing the preparation; running the checks elsewhere; the stamp warning; the skip reasons.
- Acceptance criteria:
  1. Without `--worktree`, a dirty checkout and a checkout at another commit each give one warning, in the result and on stderr, that names the reason and `--worktree`.
  2. A preparation whose checks ran gives no such warning, and neither does a brief whose checks were skipped for another reason.
  3. The guides, in both languages, and the handoff skill say what the tool does.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-review-prepare.mjs tests/isswf-review-prepare.mjs`
  - `git diff --check`
  - The job tier on the final commit, outside this list.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit that fails on the missing warning, then the GREEN commit.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in existing guides and one skill.
  - isswf-interview: not selected: the plan states the outcome and the operator accepted it (Decisions 2026-12-21).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one XS job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: the cause is known and focused tests cover it.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: a cheap regression seam exists.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: one existing warning.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The tests cover criteria 1 and 2; the review judges the texts and the condition.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): fd948d8c6a66f8f149848228ae5c9c61c8907be2
- Referenced input paths: `.factory/initiatives/I0122/plan.md`, `.factory/retrospectives/2026-12-21-i0121.md`, and the paths of the impact map.
- Grounding or prior evidence: the impact map; the byte-for-byte finding is in `.factory/initiatives/I0122/jobs/J001/A001.md`.
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed locally; CI runs the test there.

## Dependencies and ownership

- Dependencies: J001, integrated into `initiative/I0122`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0122-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0122/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the coordinator's session.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0122-j002-a001`, integrated into `initiative/I0122`.
- Finite cumulative actor/correction-call and cost limits: no worker call; 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-21.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
