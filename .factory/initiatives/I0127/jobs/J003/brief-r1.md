# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J003, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J003.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j003-a001` in its worktree only. The coordinator installs the two locked directories in the job worktree with `npm ci --ignore-scripts`; no model dispatch.
- Operation ownership: the coordinator edits and commits on the job branch, because a worker may not install packages. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the delegation and host-test dependencies have no known vulnerability that a published version fixes.
- Why this work is needed: Audit finding 3: `npm audit` reports `cross-spawn` and `zod` in `delegation/`, which every project that installs isSWF receives, and more in `tooling/host-tests`, which only CI and this repository use.
- Size: S, two manifests with their lockfiles, one advisory note of `isswf dispatch`, and the tests and guides that name the versions
- Indicative time: about 30 minutes, a guide and not a limit. Source: the versions were resolved and tried before this brief.

## Scope and acceptance

- Impact map: read at the target base.
  - `delegation/package.json` and its lockfile ship in the package. `tools/isswf-acpx-pins.mjs` holds the acpx and adapter versions, which do not change.
  - `isswf dispatch` compares only the acpx and adapter versions of an installed prefix (`resolvePinnedInstall` in `tools/isswf-dispatch-core.mjs`), so a project that updates isSWF keeps the old transitive packages in its prefix and nothing says so. The result already has an advisory `note`.
  - `tooling/host-tests/package.json` and its lockfile pin the development-only hosts. `tests/host-discovery.mjs` asserts the Pi version and `docs/en/development.md` with its Spanish mirror names it.
  - `tests/token-report.mjs` and `tests/git-evidence.md` name Pi 1.4.0 as sample data and as a past observation; they stay.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the dispatch, command guard, host discovery, Git evidence and isolation tests use both directories.
  - Build: the package holds the delegation manifest and lockfile.
  - Dead code: none expected.
  - Duplicated logic: none.
- Included paths or behavior:
  1. `delegation/`: `cross-spawn` 7.1.2, and `zod` 4.6.7 inside `pi-acp` by an override.
  2. `tooling/host-tests/`: the same two changes, `@earendil-works/pi-coding-agent` 1.11.0, and `semver` 7.8.6 inside it by an override.
  3. The assertion and the two development guides that name the Pi version.
  4. When the prefix ends in `/isswf/acpx` and holds an installed package that the release's `delegation/package-lock.json` does not hold at that path and version, the dispatch result's `note` says that the prefix is from another release and names the reinstall steps. It refuses nothing, and an install without npm's own record gives no note.
  5. Both installation guides say to reinstall the prefix after an update when that note appears.
- Explicit exclusions: the acpx, `pi-acp` and `claude-agent-acp` versions, `tooling/quality`, an audit step in CI (J004), and install rules (J005).
- Acceptance criteria:
  1. `npm audit` reports no alert in either directory, or each one left has a dated exception with its reason.
  2. `pi-acp` starts with the overridden `zod`: `initialize`, a refused session and a created session answer as with the current pins, without a model call.
  3. A foreign project is covered: a prefix installed outside this repository from the shipped `delegation/` files passes the pinned-install check, and a dispatch from a prefix installed from the earlier lockfile runs and carries the note. Shown by a dispatch test with a stand-in adapter, with a matching prefix that gives no note as the control.
  4. The dispatch and host tests pass on the new pins, and both guides name the same Pi version.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/host-discovery.mjs .`
  - `node tests/git-evidence-pi.mjs .`
  - `node tests/source-host-isolation.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/release-package.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-dispatch.mjs .` for the note.
  - isswf-writing: one sentence in both installation guides.
  - isswf-security: the attempt says what each alert was, what reaches an installed project, and what an override outside the declared range of `pi-acp` risks.
- Methodology considered:
  - isswf-writing: selected: the installation guides change
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the note has a cheap seam in the dispatch test
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: the job changes third-party code that every installed project runs
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a package that comes from another registry or without an integrity value, for a version that changed without a reason in the attempt, and for a mention of the old pins that now misleads. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the dispatch test runs the pinned copies with a stand-in adapter, and the host tests load the package in both hosts. The start of `pi-acp` is an observed run recorded in the attempt. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 30553eb9d768a2415bb0ab9bb5c036e152df03b2
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J002, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The coordinator owns `.factory/initiatives/I0127/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none, the coordinator writes the change.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j003-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 0 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
