# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J039, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J039 and Decisions of 2026-12-18.
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos"; "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j039` in its worktree only; no package installs, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium, the operator's default of 2026-12-18) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J039-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.

## Objective

- Observable outcome: An "at <40-hex>" outside the reported check entries (authorization, decisions, changed-path notes) no longer triggers `recorded-checks-other-code` or `check-without-commit`; a check entry that names other code still does; the entry separator rule (entries split on "; ") is stated in the template, or entries may contain a semicolon without being split; the refusal names the entry it read; focused tests show each case; en/es docs match. Found 2026-12-18: J018, J027, J034 and J037 attempt records needed coordinator rewording for this alone.
- Why this work is needed: finding of the I0108 workflow review (plan Decisions of 2026-12-18).
- Objective (plan): The `recorded-checks-other-code` rule reads a commit after "at" only in a reported check entry, and the attempt template and refusal say so
- Size: S, record check.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs` (`RAN_AT`, `assertRecordedChecks`), `tools/isswf-record-check-core.mjs` (`reportedChecks`, `check-without-commit`), `.factory/templates/attempt.md` (and any packaged copy), their tests, en/es docs that describe the record rules.
- Explicit exclusions: other I0108 jobs; persisted keys and record names stay unchanged; no change to grants or authority beyond the acceptance.
- Acceptance criteria:
  1. An "at <40-hex>" outside the reported check entries (authorization, decisions, changed-path notes) no longer triggers `recorded-checks-other-code` or `check-without-commit`; a check entry that names other code still does; the entry separator rule (entries split on "; ") is stated in the template, or entries may contain a semicolon without being split; the refusal names the entry it read; focused tests show each case; en/es docs match. Found 2026-12-18: J018, J027, J034 and J037 attempt records needed coordinator rewording for this alone.
- Reading map (lines at the target base; confirm them before editing): `tools/isswf-review-prepare.mjs:218-245` (`RAN_AT`, `assertRecordedChecks`); `tools/isswf-record-check-core.mjs` (`reportedChecks` and how it splits entries on "; "); Engram project `isswf`, search "recorded-checks-other-code at sha"; examples of the false refusals: `.factory/initiatives/I0108/jobs/J034/A002.md` and `jobs/J018/A002.md` on their job branches (coordinator rewording "on earlier code" and "Decisions, commit").
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-new.mjs .`; `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each. Linux and Windows path forms where paths are parsed.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the attempt template and en/es docs state the rule.
  - isswf-interview: not selected: the operator walked this finding stage by stage and accepted its acceptance text, recorded in the plan Decisions of 2026-12-18.
  - researcher: not selected: trigger does not apply.
  - design principles: selected: the rule reads one well-defined part of the record.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: each placement of "at <sha>" needs a positive and a negative case.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: a record-text fixture is a cheap seam.
  - isswf-e2e: not selected: trigger does not apply.
  - isswf-security: not selected: trigger does not apply.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: trigger does not apply.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/skills/isswf-writing/SKILL.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 6b7b7007a72bcd95768069ac87434f3e1b2011bc
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J034 (base is its reviewed head; both edit the record checker and the attempt template).
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j039`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J039/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head.
