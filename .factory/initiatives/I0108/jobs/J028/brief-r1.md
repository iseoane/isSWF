# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J028, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, Decisions of 2026-12-18 (records push guard and the proposals page).
- Trusted authorization reference: operator 2026-12-18 in conversation ("ese future-actions.md deberia constar como doc y aplicarle lo mismo que a initiatives"; "dale!" to the review), recorded in the plan Decisions.
- Request mode: started; coordinator-made direct change, reviewed independently before push.
- Repository and permitted side effects (after start): `iseoane/isSWF`; coordinator: commits on `chore/workflow-review-records`, push of that branch and a pull request after a passing review and a job-tier stamp; no merge.
- Operation ownership: the coordinator wrote the change; `isswf-reviewer` on its `claude` selection reviews it through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J028-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/reviewer.md`; isswf-review.

## Objective

- Observable outcome: a records-only push to the base branch may carry `docs/en/future-actions.md` and `docs/es/future-actions.md` as regular files, like work records; any other docs page, a look-alike name or a symlink at those paths keeps the pull request path.
- Why this work is needed: the proposals page records proposal decisions like a plan's `## Proposals`, and the I0108 review moved proposals between them; the guard refused the records push.
- Objective (plan): The records push guard treats the proposals page and its Spanish mirror as work records
- Size: S (one guard predicate, its test and two guide pages per language).

## Scope and acceptance

- Included: `tools/isswf-records-push-guard-core.mjs`, `tests/isswf-records-push-guard.mjs`, `docs/en/operations.md`, `docs/es/operations.md`, `docs/en/reference.md`, `docs/es/reference.md`; the range also carries I0108 and other initiative records and the `docs/en|es/future-actions.md` edit of 1a6d72e9 (the proposals moved to I0108 J027 and I0110).
- Explicit exclusions: the integration gate, `isswf-integrate`, the CI pull request classifier and the push trigger filter, which still count only `initiatives/`.
- Acceptance criteria:
  1. A push whose paths are records plus the two proposals pages as regular files is allowed with the grant; without the grant it is refused as before.
  2. Another docs page, `docs/fr/future-actions.md`, a `.bak` look-alike, a root `future-actions.md` and a symlinked proposals page are refused, naming the path.
  3. The refusal text and the en/es guides say what counts as a record.
  4. The future-actions edit of 1a6d72e9 matches its en/es meaning and removes only what I0108 J013-J017, J020, J027 and I0110 now cover.
- Reading map: `tools/isswf-records-push-guard-core.mjs:16-30` and `:89-92`; `tests/isswf-records-push-guard.mjs:177` and the proposals block after the entry-type check.
- Checks and expected evidence: `node tests/isswf-records-push-guard.mjs .` (3 s), `node tests/verification-ci-coverage.mjs .`, `node tooling/quality/check-docs.mjs` (1 s), `git diff --check`, `node tools/isswf-verify.mjs --project <repo> --tier job` (93 s, passed).
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides describe the rule.
  - isswf-interview: not selected: the operator stated the rule; nothing is inferred.
  - researcher: not selected: trigger does not apply; the guard is local code read in full.
  - design principles: not selected: no contract or module boundary changes; one predicate widens.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: allowed and refused path shapes need negative cases.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: not selected: the change was written test and code together by the coordinator; the negative cases are the evidence.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: selected: the guard is a process boundary; look-alike and symlink paths must not pass.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: selected: the review handoff and coverage gate the push.
- Required engineering references: `.agents/roles/references/verification-principles.md`, `.agents/roles/references/code-quality.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 9b83ca1ef690aff333d141a50b5e6bf63003688b
- Candidate: cce4abfe22143c86cbc7bb00cc0ec6429d856bae
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: the primary checkout on `chore/workflow-review-records`.
- Coordinator owns the plan, this brief and the change.

## Execution and checkpoints

- Requested model and effort: reviewer `claude` selection.
- Delivery destination: pull request from `chore/workflow-review-records` to `main`.
- Finite cumulative actor/correction-call and cost limits: one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: coordinator commits on the branch.
- Integration decision: awaiting-human for the pull request; no merge.
