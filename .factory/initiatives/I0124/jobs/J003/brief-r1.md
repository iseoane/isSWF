# Job brief

## Identity and authorization

- Job ID and brief revision: I0124 J003, r1
- Source issue or request: `.factory/initiatives/I0124/plan.md`, J003, and `.factory/initiatives/I0124/prompt-audit.md`, findings E1, E2, E3, P1 and P2.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0124 ("Ok a ambas"). They approve two corrections in the reserved release skill and procedure (E2 and E3), nothing else in those files.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0124-j003-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0124-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the instructions and guides name only directories, tests and delegation routes that exist, and the stale-statement test also searches the project-only skills.
- Why this work is needed: the audit found statements that contradict the current code. One of them, in the release skill, names a test whose phrase the stale list already holds; the test did not see it because it searches only packaged text.
- Size: S, wording corrections in about ten instruction and guide files, two of them role profiles, and a wider file set for one existing test.
- Indicative time: about 10 minutes, a guide and not a limit. Source: 19 finished first attempts of S jobs from I0114 to I0123, median 10.2 minutes, range 4.6 to 28.3 (the measurement is described in `.factory/initiatives/I0124/jobs/J002/brief-r1.md`).

## Scope and acceptance

- Impact map: read at the target base.
  - E1, `agents/` does not exist (removed in `0ce34231`): `AGENTS.md:16`, `docs/en/development.md:14`, `docs/en/architecture.md:13`, `docs/es/development.md:14`, `docs/es/architecture.md:13`. The `stale-statements` row of `.factory/verification.json:1611` lists `agents/` too.
  - E2: `.claude/skills/project-release/SKILL.md:20` names `tests/host-prerequisites.mjs`; `tooling/quality/host-checks.mjs` runs only `tests/source-host-isolation.mjs`.
  - E3: `.claude/skills/project-release/references/procedure.md:16`, "(`node tests/isswf-dispatch.mjs .` and, once merged, the J002-J004 tests)". Checked in Git history: I0103 J002, J003 and J004 added no test file. J002 and J003 extended `tests/isswf-dispatch.mjs`; J004 extended `tests/run-usage.mjs`. The audit's inference (`tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`) was wrong: those files come from other jobs.
  - P1: `.agents/roles/worker.md:3`, "Pi uses its approved subagent extension; Claude Code uses native agents."
  - P2: `.agents/roles/worker.md:65`, "on Pi the record complements the `pi-subagents` output"; `.agents/roles/reviewer.md:20`, "an unbound Agent-tool review"; `skills/isswf-coordinator/SKILL.md:6`, "Use the host's native delegation".
  - The current route: `.agents/skills/isswf-coordinator/SKILL.md`, section "Host-native default and existing legacy work", and `.agents/hosts/claude-code.md`, "Delegating with isswf dispatch", which defines a review dispatched unbound.
  - The test: `tests/stale-statements.mjs:14-15` builds its file set from `packagedFileSet`; `:52-55` reads and searches it; `:119` prints the count. `tooling/quality/stale-statements.mjs` holds the search and needs no change.
  - Its documentation: `docs/en/development.md:69` and `docs/es/development.md:69`, "every text the package can ship".
  - Tests that read these texts: `tests/worker-methodology.mjs:31` pins "unbound Agent-tool review of a commit or snapshot candidate without the exact diff", so it changes with the text and keeps the rest of its assertion; `tests/host-portability.mjs` and `tests/skill-wrapper-descriptions.mjs` read the skill entries; `tests/verification-covers.mjs` reads the verification rows.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: `tests/stale-statements.mjs` is the test under change; the meaning of the prose is judged by the review.
  - Build: none.
  - Dead code: the job tier runs Knip; no export is added.
  - Duplicated logic: the wider set reuses the same search and list; no second list.
- Included paths or behavior:
  1. `tests/stale-statements.mjs` also searches the tracked text files under `.claude/skills/` and `.pi/skills/`, with the same extensions, and asserts that this set is not empty, for example by naming the release skill. The messages no longer say that only packaged text is searched. `packagedFileSet` does not change: those skills are still not packaged.
  2. RED first: a commit with only the test change fails on `.claude/skills/project-release/SKILL.md` for `tests/host-prerequisites.mjs`. The correction of E2 makes it pass.
  3. E2 text: "The CI step `tests/source-host-isolation.mjs` is not part of `tools/check-quality.mjs`. Run it locally with `node tooling/quality/host-checks.mjs`; a `SKIPPED` line is not a pass, and a green local run does not replace exact-head CI."
  4. E3 text: "(`node tests/isswf-dispatch.mjs .` and `node tests/run-usage.mjs .`)". Nothing else changes in the release files.
  5. E1: the directory lists drop `agents/`, in both languages. The verification row drops it and gains `.claude/skills/` and `.pi/skills/`.
  6. P1 and P2: the two role profiles and the skill entry describe delegation through `isswf dispatch` on both hosts. On Pi and Claude the attempt record is complementary to the final message the dispatcher stores in `result.json`. In `reviewer.md`, "unbound" means a review dispatched without the bound evidence tools; the exact-diff rule keeps its meaning, its words `exact diff not supplied` and its canonical-home sentence.
  7. Each retired statement in packaged text (points P1 and P2) goes to `tooling/quality/stale-statements.json`, with a phrase that matches no valid current text.
  8. `docs/en/development.md:69` and its mirror say what the test searches now.
- Explicit exclusions: tools, guards, CI, `packagedFileSet`, any other text of the release skill and procedure, and any general trimming of these files (J001). Another outdated statement found on the way is reported, not changed.
- Acceptance criteria:
  1. E1, E2, E3, P1 and P2 are corrected as above, and the English and Spanish guides say the same.
  2. The test searches the project-only skills and failed on E2 before its correction.
  3. The retired packaged statements are in the list.
  4. No permission, limit, gate or release step changes. The exact-diff rule keeps its meaning.
- Checks and expected evidence: all exit 0.
  - `node tests/stale-statements.mjs .`
  - `node tests/worker-methodology.mjs .`
  - `node tests/coordinator-split.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/skill-wrapper-descriptions.mjs .`
  - `node tests/verification-covers.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair for the wider search: `node tests/stale-statements.mjs .` fails at a test-only commit and passes at the commit that corrects E2. The corrections of prose have no honest RED; the attempt says so.
  - isswf-writing: agent instructions are direct and state each rule once; the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes agent instructions and guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the repository and its history.
  - planner: not selected: one S job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the wider search has a cheap behavioral RED.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no slowness.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the reference.

The checks follow step 5 of the worker profile: focused ones while the texts change, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The test covers criterion 2; no test covers the meaning of the other texts, which the review judges. Its task lists the exact `gate-tamper` token of each flagged path, if any.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 17553d79e2aa318cab2a57913f0a9561bed796b9
- Referenced input paths: `.factory/initiatives/I0124/plan.md`, `.factory/initiatives/I0124/prompt-audit.md`, `AGENTS.md`, `.agents/roles/worker.md`, `.agents/roles/reviewer.md`, `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `skills/isswf-coordinator/SKILL.md`, `.claude/skills/project-release/SKILL.md`, `.claude/skills/project-release/references/procedure.md`, `tests/stale-statements.mjs`, `tests/worker-methodology.mjs`, `tooling/quality/stale-statements.json`, `tooling/quality/host-checks.mjs`, `docs/en/development.md`, `docs/es/development.md`, `docs/en/architecture.md`, `docs/es/architecture.md`
- Grounding or prior evidence: the impact map and the audit report.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0124-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0124/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0124-j003-a001`, integrated into `initiative/I0124`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
