# Job brief

## Identity and authorization

- Job ID and brief revision: I0138 J002, r1
- Source issue or request: https://github.com/iseoane/isSWF/issues/133 and `.factory/initiatives/I0138/plan.md`, J002.
- Trusted authorization reference: the plan Decisions 2026-12-27, which add J002 to the started I0138.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0138-j002-a001` in its worktree.
- Operation ownership: coordinator inline, because the coordinator already read the function and reproduced the defect; it also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0138-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` and current.

## Objective

- Observable outcome: for the change of issue #133 the consumer list searches `clean_up` only and names `run.sh` in `unnamed`; before, it also searched `version`, `state` and `total` and linked `LICENSE` and `Main.kt`.
- Why this work is needed: the entries are coincidences of common words. The reviewer reads them, and they use up the limits that real consumers need.
- Size: S.
- Indicative time: unknown; no source was read for it.

## Scope and acceptance

- Impact map:
  - `tools/isswf-handoff-core.mjs:433`: `declaredName` gives the name of a line; `:501`: `changedSymbols` calls it for each file and builds `symbols` and `unnamed`.
  - `tools/isswf-handoff.mjs:511`: `findConsumers`, the only caller, searches each name and passes `unnamed` on; no change.
  - Statements: `docs/en/review.md:35` and `docs/es/review.md:35` describe which names the list holds and say that no language needs its own list.
  - Tests: `tests/isswf-handoff.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior: the files above except `tools/isswf-handoff.mjs`, `tooling/quality/stale-statements.json` if a statement becomes false, and `CHANGELOG.md`.
- Explicit exclusions: no parser for here-documents; no shell detection for a file without an extension; no list of the files that name the script's path; no change for other languages; no release.
- Other projects: the rule depends on the file extension only. The handoff test uses a script beside files of another language.

- Acceptance criteria:
  1. In a file with a shell extension (`sh`, `bash`, `zsh`, `ksh`, `dash`), `name() {`, `name ()`, `function name` and an exported variable (`export NAME=`, `export NAME`, `declare -x NAME=`) give the name.
  2. Any other unindented assignment gives no name and the file is in `unnamed`. A line of a here-document such as `total = 0`, `import sys` or `export const limit = 1` gives no name.
  3. The reproduction of the issue gives `symbols: ["clean_up"]` and `unnamed: ["run.sh"]`.
  4. The names of a file with any other extension do not change.
  5. The guides say it in English and Spanish, with the limit that a here-document line that looks like a shell function still counts.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-handoff.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 to 4 in `tests/isswf-handoff.mjs`.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none; the rule sits beside `declaredName`.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing test before the change.
  - isswf-writing: the guides say what the reviewer sees for a shell file.
- Methodology considered:
  - isswf-writing: selected: two guides change.
  - isswf-interview: not selected: the issue holds the reproduction and the expected result, and the choice between its directions is technical (Decisions 2026-12-27).
  - researcher: not selected: the defect was reproduced in a scratch repository.
  - planner: not selected: one function in one job.
  - design principles: not selected: no contract, data shape or responsibility changes.
  - execution principles: not selected: a pure function.
  - verification principles: not selected: the regression test covers the acceptance.
  - isswf-debug: not selected: the cause is known and reproduced.
  - isswf-tdd: selected: `changedSymbols` is a pure function.
  - isswf-e2e: not selected: no user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no speed claim.
  - isswf-observability: not selected: no new signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: tests cover criteria 1 to 4; the choice of what counts as a name and the texts need judgment.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c48e84e9455c0c7061af6aeaa4e0a83d83922b1e, examined; the job branch starts from the tip of `initiative/I0138` after J001, which does not touch these functions.
- Referenced input paths: `.factory/initiatives/I0138/plan.md`
- Grounding or prior evidence: issue #133, reproduced on 2026-12-27 with its exact output.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0138-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: the failing test, the change, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0138-j002-a001`, integrated into `initiative/I0138`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-27.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
