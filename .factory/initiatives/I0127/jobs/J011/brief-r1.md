# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J011, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J011.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. None in the repository: the researchers only read, and the coordinator commits the records on `main`. No package installs or network.
- Operation ownership: three dispatched researchers read and return findings in their final message; the coordinator reproduces the findings, writes the attempt record and owns every commit.
- Profile path and applicable skills: `.agents/roles/researcher.md`; isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J011-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the operator has an independent assessment of the whole of isSWF at the closing head, with every finding checked by the coordinator.
- Why this work is needed: The operator asked for it before the close: "La auditoría completa, no solo de los cambios que hemos hecho" (Decisions 2026-12-23).
- Size: M, one read-only audit in three areas and the reproduction of its findings
- Indicative time: about 60 minutes, a guide and not a limit. Source: the coordinator's estimate from the size of the three areas.

## Scope and acceptance

- Impact map: read at the target base.
  - Area A, guards and authority: the command, plan commit, integration gate, publication, record location, dispatch and branch guards, their hooks for Claude Code and Pi, `tools/isswf-dispatch*.mjs`, the Git evidence server and the selection file.
  - Area B, tools and delivery: every other file of `tools/`, `delegation/`, `tooling/`, `.github/`, the package allowlists, the dependency pins and exceptions, the release and installation code, and what the tests do and do not show.
  - Area C, instructions and guides: `.agents/`, `skills/`, `.claude-plugin/`, `.factory/templates/`, `docs/`, the READMEs, the glossaries, `CHANGELOG.md`, `SECURITY.md` and `CONTRIBUTING.md`, in both languages.
  - The external audit of 1.13.0 had eleven findings and an identity finding. The plan names the job of each one.
- Quality inventory:
  - Lint: no file changes.
  - Tests: no file changes; the audit reads them as evidence.
  - Build: no file changes.
  - Dead code: a finding when an area holds it.
  - Duplicated logic: a finding when it can make two rules disagree.
- Included paths or behavior:
  1. Each area is read by one `isswf-researcher` in the same detached checkout of the closing head. It judges the code and not the reports about it.
  2. Every area is judged in three situations: this repository, a foreign project that uses isSWF with another language, test runner and package manager, and a project where isSWF is not configured. Windows and Pi are judged from the code and named as not observed.
  3. Each area says for the external findings that fall in it whether the cause is really fixed, with the line that shows it.
  4. Each finding has a file and line, the concrete input or state, the wrong result, a severity (blocking, important, minor), and how to reproduce it. A finding without a reproducible case is a question, not a finding.
  5. The coordinator reproduces each finding before it reports it, and says which ones it could not reproduce.
- Explicit exclusions: corrections of the findings, a second opinion on decisions that the plan records, performance (J012), style preferences, and old records under `.factory/initiatives/`.
- Acceptance criteria:
  1. The three areas return a complete report, or name what they could not read.
  2. The eleven findings and the identity finding each have a verdict: fixed, partly fixed or not fixed.
  3. Every finding of the report to the operator says whether the coordinator reproduced it and how.
  4. The initiative does not close while a blocking finding is open.
- Checks and expected evidence: all exit 0.
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-security: area A names the trust boundary of each finding.
  - verification principles: each finding has a case that fails for the stated reason.
- Methodology considered:
  - isswf-writing: not selected: no documentation changes
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: selected: the audit is read-only research over the whole repository
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: selected: the acceptance needs evidence beyond the existing tests
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: not selected: no cheap behavioral seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: area A assesses guards, authority and the evidence server
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: no candidate is reviewed
- Required engineering references and application evidence: `.agents/roles/references/research.md`: the report of each area.
- Required-resource consumption evidence: the report's entry for the researcher profile, the child context guide, the selected skills and the references.

The coordinator reproduces a finding with the smallest command or script that shows it, in a scratch folder or a disposable clone, and writes that command in the record.

## Independent review

- Required: no candidate review, because nothing changes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: no code changes, so no candidate is reviewed: the reproduction by the coordinator is the check.
- Coverage of the acceptance by tests: not applicable, no behavior changes.
- Review round in this job, and prior review IDs with their candidate identities: none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 471defa2e48e253c42ad22f05a7d555ab2cc05e8
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J008, integrated into `initiative/I0127`.
- Checkout of the three researchers: the detached worktree `i0127-sync` under the configured `isswf.worktreeRoot`, at the closing head. No writer uses it while they read.
- The coordinator owns the plan and this brief. It also writes `.factory/initiatives/I0127/jobs/J011/A001.md` from the three reports.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-researcher` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, high).
- Checkpoint cadence or stopping point: one report for each area, then the reproduction and the attempt record.
- Delivery destination: records on `main`; no code branch.
- Finite cumulative actor/correction-call and cost limits: 3 researcher calls, no review round and no correction cycle; subscription models only. No automatic retry or substitution.
- Commit policy: records-only commits with no attribution trailers.
- Integration decision: nothing to integrate. The findings go to the operator, and a blocking one becomes its own correction before the close.
- Return the findings, the verdicts on the external findings, what was not read, and blockers.
