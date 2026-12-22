# Job brief

## Identity and authorization

- Job ID and brief revision: I0124 J002, r1
- Source issue or request: `.factory/initiatives/I0124/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0124 ("Ok a ambas").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0124-j002-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0124-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a worker does not repeat a check that already passed on the same code, and its brief tells it roughly how long a job of its size takes.
- Why this work is needed: in I0123 J003 the worker ran every brief check on the final commit and then the job tier, which ran them again except `git diff --check`; `tests/isswf-dispatch.mjs` alone took 74.6 s before a tier of 239 s. The instructions ask for both runs.
- Size: S, one rule on testing depth in the worker's instructions and the brief guidance.
- Indicative time: about 10 minutes, a guide and not a limit. Source: the 19 finished first attempts of S jobs from I0114 to I0123, measured from the run directories (start of the run to `result.json`): median 10.2 minutes, range 4.6 to 28.3. One more S attempt (I0121 J006) reached its 30-minute timeout and is not counted. For M jobs: 11 finished first attempts, median 18.2, range 5.3 to 33.3.

## Scope and acceptance

- Impact map: read at the target base.
  - The rule's place: `.agents/roles/worker.md:37`, step 5 "Verify the changed behavior", whose bullets ask for the focused tests, the project checks, the job tier (`.agents/roles/worker.md:45`) and one report entry per check, without saying which run is enough on the final commit.
  - Texts that ask for the tier and the focused tests together: `.agents/skills/isswf-coordinator/references/dispatch.md:51`, `docs/en/operations.md:428`, `docs/es/operations.md:428`.
  - Brief guidance: `.agents/skills/isswf-coordinator/references/brief.md:27` (the checks bullet); `.factory/templates/job-brief.md:29` (the checks field) and its Objective section (the size line).
  - Contracts that must keep working: `tools/isswf-review-prepare.mjs:144` refuses a brief with no check and replays only what the brief lists, so the brief keeps its check list; `tools/isswf-review-checks-core.mjs:47` reads the backticked commands of the checks field; the attempt template's checks field (`.factory/templates/attempt.md:66`).
  - Tier behavior: `docs/en/operations.md:450`: `--tier job` runs a check only when a changed path matches its `covers`, so a brief check can be missing from a run.
  - Tests that read these texts: `tests/worker-methodology.mjs`, `tests/coordinator-split.mjs` (its `REWORDED` map lists replaced sentences), `tests/host-portability.mjs`, `tests/worker-method-evidence.mjs`, `tests/isswf-record-templates.mjs`, `tests/stale-statements.mjs`.
- Quality inventory:
  - Lint: Markdown and JSON only; the job tier runs the format check on JSON.
  - Tests: the listed tests pin parts of the texts; none covers this rule, whose meaning the review judges.
  - Build: none.
  - Dead code: none.
  - Duplicated logic: the rule lives once, in `worker.md`; the other texts point to it.
- Included paths or behavior:
  1. `worker.md` step 5 says which checks run when: the focused ones while the code changes; then, once, the job tier on the final commit; then only the brief's checks that have no passed row in that tier result. A passed row is that check's evidence: the attempt reports the tier command, its SHA and the IDs of the rows that stand for the brief's checks. Merge this with the existing bullets instead of adding a parallel list, and keep each of their other rules.
  2. The same place states the exceptions: the RED and GREEN runs of a pair; a rerun after a failure or a timeout; a check the tier did not run; and the independent review, which takes its own evidence. In a project with no job tier, the brief's checks run once on the final commit.
  3. A valid tier stamp for the exact commit is not repeated by the next actor; a new commit with code needs its own run.
  4. `dispatch.md` and both operations guides stop asking for the tier plus all the focused tests: they name the tier and the focused tests it leaves out.
  5. `brief.md` and the brief template ask for an indicative time for the job's size, from recorded runs of the same project with their source named, or `unknown` when there are none. It is a guide and not a limit: a worker that needs longer finishes the work and says so. No number of this repository goes into the packaged texts.
  6. Replaced statements go to `tooling/quality/stale-statements.json`, and `tests/coordinator-split.mjs` maps a replaced sentence only if it fails without it.
- Explicit exclusions: tools, guards, `.factory/verification.json`, CI, the review's rules, the size definitions and dispatch timeouts. No general trimming of these files: that is J001.
- Acceptance criteria:
  1. One place says which checks run at which moment, and that a passed tier row is the evidence of that check on that commit.
  2. The exceptions of point 2 are stated. No check is lost and no review or CI gate changes.
  3. The brief guidance and the template ask for the indicative time as point 5 says.
  4. No current instruction or guide still asks for the repeated run, and the English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/worker-methodology.mjs .`
  - `node tests/coordinator-split.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/worker-method-evidence.mjs .`
  - `node tests/isswf-record-templates.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence: isswf-writing: the rule reads as one instruction for an agent, stated once, with the reason; the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes agent instructions and two guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the target texts and recorded runs.
  - planner: not selected: one S job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: not selected: prose; a test that pins the wording would catch no behavior.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: the comparison with I0123 is a recorded measurement, not an optimization of a program.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: none beyond the selected method.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide and the selected skill.

This job applies its own rule: the listed checks run while the texts change, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks were run twice on the same commit, if any, so that the coordinator can compare them with I0123 J003.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. No test covers the acceptance, because it is the meaning of the texts: the review judges it. Its task lists the exact `gate-tamper` token of each flagged path, if any.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c80ea95c4652f5501c39eac4a3d943dccd3c4348
- Referenced input paths: `.factory/initiatives/I0124/plan.md`, `.agents/roles/worker.md`, `.agents/skills/isswf-coordinator/references/dispatch.md`, `.agents/skills/isswf-coordinator/references/brief.md`, `.factory/templates/job-brief.md`, `.factory/templates/attempt.md`, `docs/en/operations.md`, `docs/es/operations.md`, `docs/en/development.md`, `AGENTS.md`
- Grounding or prior evidence: the impact map; `.factory/initiatives/I0123/jobs/J003/A001.md` for the repeated checks and their times.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0124-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0124/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0124-j002-a001`, integrated into `initiative/I0124`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
