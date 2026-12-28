# Job brief

## Identity and authorization

- Job ID and brief revision: I0139 J001, r1
- Source issue or request: `docs/en/future-actions.md`, "Temporary folders", and `.factory/initiatives/I0139/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-28, which start I0139.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0139-j001-a001` in its worktree. The command may run on the real temporary directory only after its review passes.
- Operation ownership: coordinator inline, because the coordinator already read every place that creates a temporary folder and the leftovers of this machine to choose the rule, and a worker would have to read them again; it also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0139-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, current.

## Objective

- Observable outcome: `node <factory-root>/tools/isswf-temp-clean.mjs` removes the old and unused temporary folders of isSWF and prints one JSON object that names each folder removed, kept or not removed.
- Why this work is needed: a run that is killed or reaches its limit cannot clean up. On 2026-12-27 the leftovers held 1.2 GB of a `/tmp` in memory and a test failed on the quota.
- Size: S, one command with its tests and one step of the close.
- Indicative time: unknown; no source was read for it.

## Scope and acceptance

- Impact map:
  - Creators in the tools: `tools/isswf-dispatch-core.mjs:762` and `:1269`, `tools/isswf-opencode-launch-core.mjs:108`, `tools/review-checks.mjs:184`, `tools/isswf-verify.mjs:382`, `tools/check-quality.mjs:184` and `:337`, `tools/check-test-budgets.mjs:166`. All use `mkdtemp` with an `isswf-` prefix. They do not change.
  - Creators in the tests: about 130 prefixes, nearly all `isswf-`; one is `isswf live-`.
  - Links inside those folders: `tools/isswf-dispatch-core.mjs:777` links the files of the Pi agent directory, and `tools/review-checks.mjs:196` links installed dependencies.
  - Evidence in the same directory: `tools/isswf-flow.mjs:329` names `isswf-reviews`, and `tools/isswf-handoff.mjs:626` writes the handoff there by default. `tools/isswf-dispatch-core.mjs` writes `run.json` and `result.json` in a record directory.
  - Limits: `tools/isswf-dispatch-core.mjs:130` gives a large worker one hour, the longest default.
  - Consumers of a new tool: `tools/factory-package.mjs`, `tools/check-quality.mjs:324`, `tooling/quality/knip.json:24`, `tooling/quality/test-budgets.json`, `.factory/verification.json` with its hash in `.factory/project-setup.md`, `docs/en/architecture.md:35` and its mirror.
  - Instructions: `.agents/skills/isswf-coordinator/references/closing.md`, step 6, and `docs/diagrams/flow.json` if it lists the steps.
- Included paths or behavior: the new command, its test, the files above, `docs/en/verification.md`, `docs/en/future-actions.md` and their mirrors, `tests/isswf-foreign-projects.mjs` and `CHANGELOG.md`.
- Explicit exclusions: loose files, such as logs and diffs; folders of other programs; `/tmp/claude-*`; a change of the creators; a cleanup by a hook or on a schedule; a release.
- Other projects: the command needs no project and reads none, so language, CI and layout do not matter.
- Acceptance criteria:
  1. A folder is a candidate only when it is directly in the temporary directory, is a real directory and not a link, belongs to the user where the platform says so, and its name is `isswf`, a space or hyphen, and a random part of six letters or digits with a lower case letter and a capital after its first character. `isswf-reviews`, `isswf-review-backup` and `isswf-notes-Report` are not candidates.
  2. A candidate stays when anything in it changed in the last six hours, and when it holds `run.json`, `result.json` or a `*.handoff.json` at its top.
  3. On Linux a candidate stays when a process has it as working directory, has a file of it open, or names it in its command or environment. On Windows a folder that a process holds is not renamed and stays whole. On other systems only the age protects it, and the guide says so.
  4. The target of a link inside a removed folder keeps its content.
  5. A folder with directories without permissions is removed. One that cannot be removed is reported with its reason, the others are still removed, and the exit code is 1.
  6. `--dry-run` removes nothing and lists the same folders. An unknown argument is refused.
  7. The close procedure runs the command, and says that a folder that stays does not stop the close.
  8. The future actions lose this proposal and state what remains of the exam of the reviewer, in both languages.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-temp-clean.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: `tests/isswf-temp-clean.mjs` works on a temporary directory of its own and covers criteria 1 to 6; the Windows part runs in CI.
  - Build: the package check covers the new file.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: no tool removes folders of another run today.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing tests before the command.
  - isswf-writing: the close step says what to run and what to do with its result.
- Methodology considered:
  - isswf-writing: selected: a guide and an agent instruction change.
  - isswf-interview: not selected: the operator accepted the proposal as written and its open details are technical (Decisions 2026-12-28).
  - researcher: not selected: the creators and the leftovers were read directly.
  - planner: not selected: one command in one job.
  - design principles: not selected: no shared contract or data shape changes.
  - execution principles: selected: the command repeats at each close and runs beside live work.
  - verification principles: not selected: the tests cover the acceptance.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the command is a cheap seam.
  - isswf-e2e: not selected: no user journey changes.
  - isswf-security: not selected: it runs as the user on the user's folders; the review checks links and ownership.
  - isswf-performance: not selected: no speed requirement.
  - isswf-observability: not selected: the JSON result is enough.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/execution-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the command deletes folders, so what it can match and follow needs independent judgment.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 01d84bd9600c33f9f9e23371c48ea8a5cc954802
- Referenced input paths: `.factory/initiatives/I0139/plan.md`
- Grounding or prior evidence: on this machine, 2026-12-28, the folders that match criterion 1 are test fixtures and scratch worktrees; none holds a run record.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0139-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: the failing tests, the command, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0139-j001-a001`, integrated into `initiative/I0139`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
