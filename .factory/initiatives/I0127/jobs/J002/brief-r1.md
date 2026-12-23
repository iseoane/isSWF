# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J002, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j002-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the merge-risk floors see a weakened or deleted test, as `isswf-integrate` does, and a project can declare in one file the CI and quality paths that isSWF does not know.
- Why this work is needed: `riskFloors` passes every path to the gate-tamper check as changed, with no content, so a job that deletes a test or removes its assertions gets no floor. A project whose CI or quality configuration has another name has no way to say so. Both were in finding 1 of the audit, and the coordinator reproduced them.
- Size: M, the risk floor, its caller and a project declaration read at the base by three commands
- Indicative time: about 25 minutes, a guide and not a limit. Source: M jobs of I0121 to I0125.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-risk-floor-core.mjs` `riskFloors` takes `paths` and calls `gateTamperFlags` with `deleted: false` and empty lines. Every gate flag floors `rollback-cost` at `medium`.
  - `tools/isswf-handoff.mjs` `handoffFloors` calls it with `changedFiles`, the names of `base..candidate`. `visualEvidence` in the same file is the precedent for a project file read at the base.
  - `tools/isswf-gate-tamper-changes.mjs` `jobChanges({ git, head, into })` reads deletions and test content from the merge base. With `into` equal to the review's base it gives the changes of `base..candidate`.
  - `tools/isswf-integrate.mjs` `unnamedTamper` (used by `integrate` and by the preflight of `close`) and `tools/isswf-review-prepare.mjs` `jobTamperFlags` call `gateTamperFlags(jobChanges(...))`.
  - `tools/isswf-visual-surfaces-core.mjs` is the precedent for the parser: `schemaVersion`, a named code and `detail`. `tools/isswf-person-paths-core.mjs` `matchPersonPaths` matches globs, without regard to case and with Windows separators.
  - A new tool file must be added to `tools/factory-package.mjs`, to the package test and to the check lists as `tools/isswf-visual-surfaces-core.mjs` is; `isswf-verify --stale` names the manifest entries.
  - Tests: `tests/isswf-risk-floor.mjs`, `tests/isswf-handoff.mjs`, `tests/isswf-gate-tamper.mjs`, `tests/isswf-integrate-refusals.mjs`, `tests/isswf-review-prepare.mjs`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the floors are tested with paths only; nothing tests a declaration.
  - Build: the package allowlist names each tool file.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: three commands compute the flags; the declaration must be read in one place for all three.
- Included paths or behavior:
  1. `riskFloors` receives the change set (`path`, `deleted`, `added`, `removed`) and gives it to the gate-tamper check. `handoffFloors` builds it with `jobChanges`. `test-deleted`, `test-skip` and `test-assertions-removed` floor `verification` at `medium`, because they reduce what the checks prove; the other flags keep their floor.
  2. `<state>/project-guards.json`: `{ "schemaVersion": 1, "ciPaths": ["<glob>"], "qualityPaths": ["<glob>"] }`, both lists optional. A path that `ciPaths` matches is flagged `workflow`, and one that `qualityPaths` matches is flagged `quality`. The lists only add: a path that is flagged today stays flagged, and one path gets each flag once.
  3. The three commands read the file through one function, at the commit the change is measured from (the merge base of the job's head and its target, or the review's base), so a job cannot change the rules that judge it.
  4. `project-guards.json` in either state directory is itself a `quality` file of the built-in list, so adding, changing or deleting it is flagged.
  5. A file that is not valid JSON, has another `schemaVersion`, an unknown key, or a list that is not made of non-empty strings refuses with the code `project-guards-invalid` and the reason in `detail`. `isswf-review-prepare` and `isswf-handoff review` also parse the file at the candidate when the change touches it and refuse the same way, so a malformed file does not reach the base through a reviewed job.
  6. The refusal says that a malformed file at the base is corrected on the base branch, outside the job.
  7. Both operations guides describe the file next to the flags, with one example, and say that an unknown key is refused. The guides name no initiative.
  8. The setup skill mentions the file in one or two sentences where it asks about visual surfaces: it is optional, and it is written only from the operator's answer.
- Explicit exclusions: `lockedInstalls` and any install rule (J005), a file for this repository, a way to remove a built-in path, new built-in names, `REVIEW.md`, and the token format.
- Acceptance criteria:
  1. The floor line of a handoff whose candidate deletes a test, adds a skip or removes assertions states `verification:medium` with the path and the flag. One whose test gains assertions does not. Shown through `isswf-handoff review` on a real Git fixture, not only on the core.
  2. With a declaration at the base, a changed path that it matches is flagged by `isswf-integrate`, named in the task lines of `isswf-review-prepare` and present in the floor line. A Windows spelling matches too.
  3. A job that adds or changes `project-guards.json` is flagged `quality`, and its own version does not affect its own flags.
  4. Each malformed shape refuses with `project-guards-invalid` and a reason, in the three commands at the base, and in the two review commands at the candidate. Nothing is written or merged after the refusal.
  5. A project without the file gives the same flags, floors and output as before, except for the test floors above.
  6. The English and Spanish guides say the same, and the file example in them parses.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/isswf-risk-floor.mjs .`
  - `node tests/isswf-integrate.mjs .`
  - `node tests/isswf-integrate-refusals.mjs .`
  - `node tests/isswf-integrate-initiative.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/isswf-record-check.mjs .`
  - `node tests/isswf-visual-surfaces.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/release-package.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-risk-floor.mjs .` for the content of the change. The declaration may have its own pair; if it does not, the attempt says why.
  - isswf-writing: the guides stay readable for people.
  - isswf-security: the declaration is project input that decides a gate. The attempt says who can write it, from which commit it is read, and what a hostile or broken file can and cannot do.
- Methodology considered:
  - isswf-writing: selected: the job changes both operations guides and one skill
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: a new project file is a contract that three commands read
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the floor core is a pure function with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: project input decides what a gate flags
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: the shape of the file and the one place that reads it. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a route by which a job changes the rules that judge it, for a malformed file that passes as absent, and for a command that reads the file from another commit than the others. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: unit cases for the parser and the floors, and command cases on Git fixtures for the three commands; the review reads the wording of the guides. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b565f8580f26481a6c590c3626517811d79352ed
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J001, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j002-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
