# Job brief

## Identity and authorization

- Job ID and brief revision: I0144 J001, r1
- Source issue or request: `.factory/initiatives/I0144/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-29 ("si") and 2026-12-30 ("Ok").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Read the code and run its tests locally; write only under `.factory/initiatives/I0144/`. No model call.
- Operation ownership: coordinator inline: a reading with measurements and no code.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-performance.
- Coordinator-assigned ID; do not reuse it: I0144-J001-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout.

## Objective

- Observable outcome: the operator can decide, with measured data, what to do with the slow tests.
- Why this work is needed: the full local check takes about 410 s, and tests fail by their time limit when other work uses the computer.
- Operator sees or pays: yes: the list of proposals.
- Size: S
- Job kind: ordinary
- Indicative time: unknown; no finished job of this kind has a recorded time.

## Scope and acceptance

- Impact map:
  - `.factory/verification.json`: the checks of the job and initiative tiers. `tools/isswf-verify.mjs` runs them.
  - `tools/check-quality.mjs`: runs the test scripts again inside the check `check-quality`, with the limits of `tooling/quality/test-budgets.mjs`.
  - `.github/workflows/quality.yml`: the CI jobs that run the same scripts.
  - The slow scripts under `tests/`. Nothing reads the report.
- Included paths or behavior: the 10 slowest scripts of the close verification of I0143 and `tests/isswf-dispatch.mjs`.
- Explicit exclusions: no change of a test, a check, a limit or a workflow.
- Other projects: the audit is of this repository; a proposal for a tool that other projects use says so.
- Acceptance criteria:
  1. For each script: its time, what takes it, the defects it detects and the tests that cover the same.
  2. Which checks run more than once on the same code, locally and in CI.
  3. For each proposal: the time it saves, what is lost and how to check that nothing else is lost. Facts and inferences are apart.
- Checks and expected evidence: both exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: not applicable, no code changes.
  - Tests: the audited scripts pass at the base (close verification of I0143).
  - Build: not applicable.
  - Dead code: not applicable.
  - Duplicated logic: the repeated runs are the subject.
- Selected methods and required evidence:
  - isswf-performance: a measured baseline and comparable measurements before any claim of time saved.
- Methodology considered:
  - isswf-writing: not selected: one internal record.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the coordinator reads and measures the code itself.
  - planner: not selected: one report.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: nothing runs in production.
  - verification principles: not selected: no code changes.
  - isswf-debug: not selected: there is no defect to explain.
  - isswf-tdd: not selected: there is no behavior change.
  - property tests: not selected: no new test is written.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: no access boundary changes.
  - isswf-performance: selected: the job measures time.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: no review is dispatched.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for the selected skill.

## Independent review

- Required: no: the job changes no code, and each accepted proposal gets its own job with a review.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 089792837867ffbffb23b845ff482c32ebc17753
- Referenced input paths: `.factory/initiatives/I0144/plan.md`
- Grounding or prior evidence: the close verification of I0143 took 412 s at the base. In it `isswf-dispatch` took 196 s and `check-quality` 200 s, and at least 12 scripts ran once alone and once inside `check-quality`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the main checkout, only for the records.
- The coordinator owns the plan, this brief and the attempt record.

## Execution and checkpoints

- Requested model and effort: none: no dispatch.
- Checkpoint cadence or stopping point: the report, then the proposals to the operator.
- Delivery destination: `origin/main`, records only.
- Finite cumulative actor/correction-call and cost limits: no model call.
- Commit policy: no attribution trailers.
- Integration decision: none; there is no code.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
