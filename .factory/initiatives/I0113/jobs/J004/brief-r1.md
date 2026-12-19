# Job brief

## Identity and authorization

- Job ID and brief revision: I0113 J004, r1
- Source issue or request: `.factory/initiatives/I0113/plan.md`, J004; retrospective `.factory/retrospectives/2026-12-19-i0108.md`, proposal P-D.
- Trusted authorization reference: the operator started I0113 on 2026-12-19 in conversation ("Ok", then "No, empieza I0113"), recorded in the I0113 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0113-j004-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: merge into `initiative/I0113` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0113-J004-r1
- Memory and index: Engram project `isswf`. Codegraph available: yes. It indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`, `.agents/skills/isswf-tdd/SKILL.md`.

## Objective

- Observable outcome:
  - When `isswf-review-prepare prepare` skips a check as `checkout-not-clean`, the skip names the dirty paths of `git status --porcelain`.
  - When every brief check is skipped on a reused `--worktree`, the preparation says so loudly instead of handing off silently.
- Why this work is needed: in I0108 J046, reviews V002 to V005 ran on a reused review worktree that had changes. Every brief check was skipped as `checkout-not-clean` without naming a path, so four passes rested on the worker's self-reports.
- Objective (plan): When review preparation skips checks as checkout-not-clean, it names the dirty paths.
- Size: S, one tool diagnostic.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-review-prepare.mjs`, `namedChecks` (line 175). Line 192 decides `checkout-not-clean` from `git status --porcelain --untracked-files=all`, and each skipped command gets only the reason.
    - Add the dirty paths to the skip. A field on each `checkout-not-clean` entry (for example `paths`), or one field on the block, both work. Cap a long list and say how many were left out.
    - Keep the `reason` value `checkout-not-clean` unchanged: readers and tests match it.
    - The block's bytes must stay deterministic for the same tree, so sort the paths.
  - The warning:
    - `prepareReview` knows whether the worktree was reused (`checkout.reused`, line 362; `worktreeReused` in its output, line 388).
    - When the worktree is reused and no brief check ran because of `checkout-not-clean` or `checkout-not-at-candidate`, add a warning to the printed result and to stderr. It must name the reason and the paths, and tell the coordinator to clean or remove the worktree and prepare again.
    - Whether to refuse instead of warn is your call: state it, with the reason, in the attempt record. The plan says "warns", so a refusal needs a strong reason, for example that no supported flow needs a dirty reused worktree.
  - The mechanical Verification floor (`docs/en/operations.md`, "floors Verification at `high`") already counts skipped checks. Keep it working.
  - Tests in `tests/isswf-review-prepare.mjs`, next to the existing dirty-checkout case (lines 328 to 330):
    - The skipped entries name the dirty paths, sorted.
    - A reused worktree with changes produces the warning.
    - A clean reused worktree produces no warning.
    - Write the failing cases first (TDD) and record the red and green pair.
  - Docs: update the `checkout-not-clean` sentence of `docs/en/operations.md` (the `tools/isswf-review-prepare.mjs` paragraph, line 353) and the same place in `docs/es/operations.md`.
- Explicit exclusions:
  - No change to which checks run, the run limit, the replay or the merge-risk floors.
  - No cleaning or resetting of the reviewer's worktree by the tool.
- Acceptance criteria:
  1. A `checkout-not-clean` skip in the `isswf.review-checks` block names the porcelain paths, sorted.
  2. Preparing a review on a reused `--worktree` where no brief check runs because of the checkout prints a warning, in the JSON result and on stderr, that names the reason and the paths.
  3. The focused test covers both, and its red and green pair replays.
  4. `node tools/check-quality.mjs` passes on Linux, with no model calls.
- Impact map: at base fbfe121210a07fa2938a26f3731ac4fd828304b5.
  - Consumers of the change:
    - Every review preparation, through `isswf-review-prepare prepare`, on Claude Code and Pi.
    - Readers of the review-checks block: the reviewer, `tools/isswf-handoff.mjs` (`envelope.checks`) and the mechanical floor code (`riskFloors`).
    - Paths may contain spaces or non-ASCII characters. Use `-z` or Git's quoting consistently on Linux and Windows.
  - Existing guards and checks: `tests/isswf-review-prepare.mjs`, `tests/review-checks.mjs` and `tests/isswf-handoff.mjs`.
  - Reusable helpers and contracts: `gitOr`, the `skipped` entries `{ command, reason }`, and the printed result of `prepareReview`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no lint gap in the touched files.
  - Tests: `tests/isswf-review-prepare.mjs` covers `namedChecks` and the worktree reuse. This job adds the cases above.
  - Build: no build step.
  - Dead code: Knip runs in CI. Keep new exports used.
  - Duplicated logic: run `git status` once and reuse its output for both the reason and the paths.
  - Timeout: `tests/isswf-review-prepare.mjs` already uses about 55 % of its timeout. Add cases inside an existing fixture rather than new repositories where you can.
- Reading map: the paths of the impact map, the retrospective P-D row, and Engram project `isswf`.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`, `node tests/review-checks.mjs .` and `node tests/isswf-handoff.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: one doc sentence in each language.
  - isswf-interview: not selected: the proposal was accepted with a clear outcome.
  - researcher: not selected: the four rounds are counted in the retrospective.
  - planner: not selected: one diagnostic in one function.
  - design principles: not selected: the trigger does not apply.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tests must fail on the real defect, a dirty reused worktree that skips every check without naming a path.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: a cheap local regression in an existing test file; write the failing cases first.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: not selected: no trust boundary changes; the paths are the reviewer's own worktree.
  - isswf-performance: not selected: one extra field from a command that already runs.
  - isswf-observability: not selected: a diagnostic message only.
  - isswf-handoff: not selected: the handoff files are unchanged apart from the checks block's new field.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes. `tools/isswf-review-prepare.mjs` prepares every review and its checks block feeds the mechanical floors.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): fbfe121210a07fa2938a26f3731ac4fd828304b5
- Referenced input paths: `.factory/initiatives/I0113/plan.md` and `.factory/retrospectives/2026-12-19-i0108.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. J001, J002 and J003 are integrated in the base.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0113-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker writes the attempt record at `.factory/initiatives/I0113/jobs/J004/A001.md` before it ends its turn.
