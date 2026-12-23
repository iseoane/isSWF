# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J019, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J019; finding F5 of the review J017 V002.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's answer "Ahora" and the start of I0127.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j019-a001` in its worktree only. No package changes.
- Operation ownership: coordinator inline, because the job is XS. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0127-J019-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: `node tooling/quality/check-docs.mjs` fails when a statement of the stale list is in a guide of `docs/en/` or `docs/es/`, or in a root guide that it already reads.
- Why this work is needed: the check applies the list only to the files directly under `docs/`, and 29 entries have the scope `docs/*.md`, although many of them quote the language guides. A retired sentence can return there unseen.
- Size: XS, one more use of an existing check, the scope of 29 list entries and one sentence in two guides
- Indicative time: about 30 minutes, a guide and not a limit. Source: the size of the change.

## Scope and acceptance

- Impact map: read at the target base.
  - `tooling/quality/check-docs.mjs`: the loop over `pairs` reads every bilingual guide; the loop over `technical` is the only one that calls `findStale`.
  - `tooling/quality/stale-statements.mjs`: in a scope, `*` stays in one path segment and `**` crosses segments. It does not change.
  - `tests/stale-statements.mjs` reads the same list for the packaged texts, so a wider scope also applies there.
  - `tests/documentation.mjs` runs the checker on a copy of the repository texts.
- Included paths or behavior:
  1. `tooling/quality/check-docs.mjs` applies the list to each guide of `pairs`.
  2. `tooling/quality/stale-statements.json`: the scope `docs/*.md` becomes `docs/**`, and the replaced sentence of the development guide is added.
  3. `tests/documentation.mjs`: a listed statement in an English guide, a Spanish guide and the root README is refused.
  4. `docs/en/development.md` and `docs/es/development.md` say what the check reads.
- Explicit exclusions: the meaning of a scope, `tests/stale-statements.mjs`, `CHANGELOG.md`, `AGENTS.md`, `REVIEW.md` and the records of initiatives.
- Acceptance criteria:
  1. A listed statement in `docs/en/`, in `docs/es/` or in `README.md` fails `check-docs` with the name of the file.
  2. No entry keeps the scope `docs/*.md`, and the current guides pass.
  3. The check stays out of the release package, so a foreign project sees no change.
- Checks and expected evidence: all exit 0.
  - `node tests/documentation.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/documentation.mjs .`.
  - isswf-writing: the development guide in both languages.
- Methodology considered:
  - isswf-writing: selected: the development guides change
  - isswf-interview: not selected: the operator approved the outcome (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the checker and its list
  - planner: not selected: one XS unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: the acceptance is covered by an existing test file
  - isswf-debug: not selected: the cause is known
  - isswf-tdd: selected: the checker has a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a current guide that the check still does not read and for an entry whose wider scope refuses correct text.
- Coverage of the acceptance by tests: `tests/documentation.mjs` for criterion 1, `check-docs` itself for criterion 2. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 926bf29dab06f09ae65f1eea8618af4b41045df5
- Referenced input paths: `.factory/initiatives/I0127/plan.md`
- Grounding or prior evidence: the list applied to the current guides, as written and with the wider scope, finds nothing (coordinator, 2026-12-23).
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J018, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j019-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0127/jobs/J019/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none, the coordinator writes the change.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j019-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 0 worker calls, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
