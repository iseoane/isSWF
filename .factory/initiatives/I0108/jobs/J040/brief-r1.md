# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J040, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J040 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("lo de que las verificaciones queden sin sello no lo podemos solventar para que deje de pasar?"; "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j040` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J040-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: `isswf-verify --tier job` states in its JSON whether the stamp was written or withheld and why, and a whole job-tier run whose checks pass but whose stamp is withheld exits non-zero with a named code; the attempt record check refuses an `isswf-verify` job-tier entry that reports a pass at a commit with no stamp in the store (code that differs only in work records counts, as for the integration gate), naming the entry; the worker profile or attempt template says the tier runs on a clean, committed tree; focused tests; en/es docs.
- Why this work is needed: J018, J032, J029, J003, J020 and J027 passed review unstamped: their workers reported a passing job tier, but the run withheld the stamp (reported only on stderr) and still exited 0, so integration later refused them with `not-stamped`.
- Objective (plan): A job-tier run that passes without writing its stamp can no longer be reported as a pass
- Size: S, verification and record check.

## Scope and acceptance

- Included: `tools/isswf-verify.mjs`, the attempt record check (`tools/isswf-record-check-core.mjs` and what it needs to read the stamp store, reusing the integration gate's stamp admission instead of a second copy), `.agents/roles/worker.md` or `.factory/templates/attempt.md`, their tests, `.factory/verification.json` and `tooling/quality/test-budgets.json` if a test changes, and the en/es docs that describe `isswf-verify` and the record check.
- Explicit exclusions: other I0108 jobs; persisted keys, stamp file format and record names stay unchanged; the integration gate's admission rules do not change; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. `isswf-verify --tier job` (and the other tiers that stamp) reports in its JSON whether the stamp was written or withheld, with the reason when withheld; a run whose checks pass but whose stamp is withheld exits non-zero with a named code. `--no-stamp` and `--only` keep their current meaning.
  2. The attempt record check refuses an `isswf-verify` job-tier check entry that reports a pass at a commit with no stamp in the store, naming the entry; a commit whose code equals a stamped commit's except for work records counts as stamped, by the same rule the integration gate uses. When the stamp store cannot be read the check says so instead of refusing silently or passing silently.
  3. The worker profile or the attempt template says the job tier runs on a clean, committed tree.
  4. Focused tests for each criterion; en/es docs updated; Linux and Windows path forms where paths are parsed.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-verify.mjs:263-294` (`withheldStamp`, `writeStamp`) and `:378-384` (the withhold warning and the returned JSON) and the CLI exit code below them; `tools/isswf-integration-gate-core.mjs` (`ownStampAdmits`, `stampBaseMatches`, `equivalentStampAdmits`); `tools/isswf-record-check-core.mjs` (check entries `at <sha>:` and existing check-entry rules); `tests/isswf-verify.mjs`, `tests/isswf-record-check.mjs`; `.agents/roles/worker.md`; `.factory/templates/attempt.md`; Engram project `isswf`, search "isswf-verify withholds the job stamp silently".
- Checks and expected evidence: `node tests/isswf-verify.mjs .`, `node tests/isswf-record-check.mjs .`, the tests of the integration gate if its module is touched, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job` on a clean committed tree (it must now exit 0 and report the stamp written); wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: the doc change is a short behavior note in existing guides.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the change decides when a verification result counts as a pass.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: each criterion has a cheap local failing test first.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): f3a9153c2b328d23bbb0d645367665e9a6aa197c
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J003, with every finished job integrated.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j040`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J040/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
