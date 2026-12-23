# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J012, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J012.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j012-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker measures and commits only its attempt record; the coordinator owns Git remote operations and the plan.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-performance.
- Coordinator-assigned ID; do not reuse it: I0127-J012-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the operator can choose, from measured proposals, how to make isSWF use less time, memory and CPU.
- Why this work is needed: The operator asked for it: "Haz también una auditoría independiente para ver como podemos optimizar en tiempos, consumo de memoria y consumo de cpu" (Decisions 2026-12-23).
- Size: S, one measurement session and one report
- Indicative time: about 60 minutes, a guide and not a limit. Source: the coordinator's estimate from the duration of one job tier and one full check.

## Scope and acceptance

- Impact map: read at the target base.
  - What an operator of any project waits for: the hooks that Claude Code and Pi run for each call, `isswf-dispatch`, `isswf-status`, `isswf-review-prepare`, `isswf-handoff`, `isswf-verify`, `isswf-integrate` and `isswf-ci-state`.
  - What a developer of isSWF waits for: the job and initiative tiers, `tools/check-quality.mjs`, `tooling/quality/test-budgets.json` with the processes of each test, the CI workflows, and the size of the temporary files. `/tmp` is memory on this machine. `tests/isswf-review-prepare.mjs` uses more than half of its 60 s limit and has failed on it under load.
  - `.agents/skills/isswf-performance/SKILL.md` holds the method.
- Quality inventory:
  - Lint: no file changes.
  - Tests: no file changes; they are measured.
  - Build: no file changes.
  - Dead code: not in scope.
  - Duplicated logic: a proposal when repeated work costs time.
- Included paths or behavior:
  1. Measure on the closing head with nothing else running. Each number has the command, the number of runs, the median and the spread, and the state of the caches.
  2. Measure wall-clock time, CPU time and peak memory, and count the processes that each command starts.
  3. Find where the time goes before a proposal: a profile or a count, not a guess.
  4. Measure the hooks also in a small foreign project and in a folder where isSWF is not configured, because each call of every project pays for them.
  5. Return the proposals in order of gain. Each one has the measurement, the expected gain and how it was estimated, the risk, the size of the change, and what would show that it works. A proposal that weakens a guard, a check or a test says so.
- Explicit exclusions: any change to the code, to the tests or to the configuration, measurements that call a model or the network, and Windows or CI numbers that were not observed.
- Acceptance criteria:
  1. The report has a table of measurements for the two groups of the impact map.
  2. Each proposal names its measurement, gain, risk and size.
  3. The report says what was not measured and why.
  4. No file changes other than the attempt record.
- Checks and expected evidence: all exit 0.
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-performance: comparable runs with their spread, and a profile for each bottleneck that a proposal names.
- Methodology considered:
  - isswf-writing: not selected: no documentation changes
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: not selected: no cheap behavioral seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: selected: the work measures time, memory and CPU and proposes improvements
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: none: no code changes.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The job tier and the full check are run as measurements. No candidate needs a stamp.

## Independent review

- Required: no.
- Reason: the job changes no code, test or configuration, so there is no candidate to review. The coordinator repeats the measurement of each proposal that it recommends to the operator.
- Coverage of the acceptance by tests: not applicable, no behavior changes.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f0be11ccd3d514ee89b0994be3ac4e08bca21113
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J011 and J013 to J016, whose agents must have finished, so that no other work distorts a measurement.
- Exclusive writable checkout or worktree: `i0127-j012-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J012/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j012-a001`, from which the coordinator copies the attempt record to `main`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, no review rounds and no correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
