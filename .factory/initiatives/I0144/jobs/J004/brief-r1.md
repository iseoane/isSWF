# Job brief

## Identity and authorization

- Job ID and brief revision: I0144 J004, r1
- Source issue or request: `.factory/initiatives/I0144/plan.md`, J004; P1 of `.factory/retrospectives/2026-12-30-i0143.md`.
- Trusted authorization reference: the plan Decisions 2026-12-30, "Ok adelante con tus recomendaciones".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0144-j004-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: the change removes code and its tests. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0144-J004-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: `isswf-misses methodology` prints the decisions and the decline reasons, and no consumption counts.
- Why this work is needed: the counts come from free text that each author writes in a different way. Two retrospectives in a row found them misleading, and the last one found seven attempts that counted nothing.
- Operator sees or pays: yes: a shorter report of that command. No cost.
- Size: XS
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size has a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-methodology-usage-core.mjs`: `consumptionSegments` (line 14), `classify` (line 29), `words`, `matchers`, `FIELD`, `ATTEMPT` and the `consumption` output. Its caller `tools/isswf-misses.mjs` prints the result as it is.
  - `tests/isswf-ledger.mjs` lines 374 to 462: the attempt fixtures, the expected counts and two tests of the counts.
  - `docs/en/review.md` line 82 and `docs/es/review.md` line 82: they describe the output.
  - `CHANGELOG.md` and `tooling/quality/stale-statements.json`: the change of a documented output.
- Included paths or behavior: the files above.
- Explicit exclusions: the `Required-resource consumption` field of the attempt record, its rules and `isswf-trace-reads`; the counts of decisions.
- Other projects: the command loses one key in every project. No tool of isSWF reads that key.
- Acceptance criteria:
  1. Each resource of the output has `resource`, `selected`, `declined`, `absent` and `declineReasons`, and nothing else.
  2. The decisions and the reasons do not change.
  3. The attempt template and its checks do not change.
  4. Both guides describe the output as it is.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-ledger.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the output has its test, which now compares it whole.
  - Build: not affected.
  - Dead code: the removed helpers have no other user; Knip runs in the job tier.
  - Duplicated logic: not affected.
- Selected methods and required evidence:
  - isswf-tdd: the test that compares the whole output fails before the change, in a commit apart.
- Methodology considered:
  - isswf-writing: not selected: one sentence leaves two guides.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the retrospective found the facts.
  - planner: not selected: one removal.
  - design principles: not selected: the output loses one key and no shape is chosen.
  - execution principles: not selected: no step changes its order.
  - verification principles: not selected: the tests cover the acceptance.
  - isswf-debug: not selected: there is no defect.
  - isswf-tdd: selected: the output has a cheap test.
  - property tests: not selected: no input is parsed.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: no access boundary changes.
  - isswf-performance: not selected: no time is at stake.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: None.
- Required-resource consumption evidence: the attempt's entry for the selected skill.

## Independent review

- Required: yes, combined: the output of a public command changes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): e22a3ddd82b9cecb7c03ccacee0dd3659d0e235b
- Referenced input paths: `.factory/initiatives/I0144/plan.md`, `.factory/retrospectives/2026-12-30-i0143.md`
- Grounding or prior evidence: the retrospective of I0143. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0144-j004-a001`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the test, the change, then the attempt record.
- Delivery destination: `origin`, branch `i0144-j004-a001`, integrated into `initiative/I0144`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The operator granted the merge to `main` on green CI.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
