# Job brief

## Identity and authorization

- Job ID and brief revision: I0117 J001, r1
- Source issue or request: GitHub issue #88 (iseoane/isSWF), from agent-depot I0038; `.factory/initiatives/I0117/plan.md`, J001.
- Trusted authorization reference: the operator started I0117 on 2026-12-20 in conversation ("Adelante", after the coordinator asked whether to start I0117 with J001), recorded in the I0117 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0117-j001-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch and of `initiative/I0117`, the records on `main`, and the merge of the reviewed job into `initiative/I0117` with `isswf-integrate`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0117-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout and its index predates the running engine, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: the record check refuses a new attempt record (`A<nnn>.md`) in which a field still holds a template placeholder, the backticked `` `<...>` `` value that `.factory/templates/attempt.md` gives each field. This holds for every role, including attempt records the coordinator writes with `isswf-record-new create` and fills by hand. Records present at the base stay valid.
- Why this work is needed: issue #88 reports coordinator attempt records committed with `<...>` placeholders left in some fields; `role-field-unfilled` covers only the diagnostician and researcher fields. In this repository, 295 attempt records changed since 2026-12-10 and many keep placeholder lines (for example `.factory/initiatives/I0108/jobs/J005/A001.md:82-84`, `.factory/initiatives/I0108/jobs/J003/A004.md:17-20`). The condition is mechanical, so AGENTS.md asks for a check.
- Size: XS, one record-check rule and its tests, template note and docs.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-record-check-core.mjs`: a new rule for new attempts, called in `checkRecord` in the `newRecord === true && name[0] === 'A'` block (around lines 1166 to 1175). Suggested code `placeholder-unfilled`, also added to `TEMPLATE_RULES` (around lines 1078 to 1101) so the refusal carries its hint.
    - A field holds a placeholder when the value after its label, or a nested bullet line under it, is only a template placeholder: after trimming and removing one pair of wrapping backticks and an optional final period, it starts with `<` (the same test as `filledValue`, around lines 157 to 161). A filled value that mentions `<sha>` or `<base>` inside other text is not a placeholder.
    - Leave out what another rule already reports, so one defect is not reported twice: `Run:` lines (`run-id-unfilled`), and the role fields `role-field-unfilled` checks for the record's own role (`ROLE_FIELDS`, around line 164).
    - The message names the field and line and says how to fix it: fill the value; delete the line where the template says to (role-only lines for another role, `Visual captures:` without a matched surface); or write `not applicable: <reason>` (or `None.`) for a conditional field that does not apply.
    - Reuse `bareLine`, `filledValue`, `indentOf` and `recordLines` rather than a second parser.
  - `.factory/templates/attempt.md`: one rule-note line for the new code in the "Rules the record check enforces" list (lines 5 to 18), keeping every label. Refresh any pinned template hash the tests or `.factory/verification.json` hold.
  - `tests/isswf-record-check.mjs`:
    - Refused: a new worker attempt that keeps a placeholder on a label line (for example `Required-resource consumption:`); one that keeps a nested placeholder bullet under `Checks run and observed results:`; a worker attempt that keeps the diagnostician placeholder lines; a coordinator-role attempt with a placeholder.
    - Passing: a filled attempt; a value that mentions `<sha>` inside filled text; a placeholder in a record checked with `newRecord: false`; a researcher attempt with an unfilled `Researcher reading map:` reports only `role-field-unfilled`; a `Run: claude agent=<id>` line reports only `run-id-unfilled`.
  - `tests/isswf-record-templates.mjs`: register the rule with the attempt template (the rule list around lines 20 to 60 and the cases around lines 100 to 120).
  - `docs/en/operations.md` and `docs/es/operations.md`: one sentence after the `role-field-unfilled` item (line 49), and the code in the template-rule list (line 52), in both languages.
- Explicit exclusions:
  - Review records (`V<nnn>.md`): their skeleton and fields have their own rules.
  - No change to `isswf-record-new`, to the record write guard, or to the plan commit guard beyond what they already get from `checkRecord`.
  - Do not edit any committed attempt or review record.
- Acceptance criteria:
  1. `node tests/isswf-record-check.mjs .` covers the refused and passing cases above; the refusal cases fail before the rule exists (RED) and pass after it (GREEN).
  2. Every record committed in this repository still passes the record check run by `node tools/check-quality.mjs` (they are checked with `newRecord: false`).
  3. The template note and both docs mirrors name the rule; `node tests/isswf-record-templates.mjs .` and `node tooling/quality/check-docs.mjs` pass.
  4. `node tools/check-quality.mjs` passes on Linux with no model calls. The rule is a pure function over text, so Windows runs it in CI.
- Impact map (at base 981652136663f08c8493cda89ceea3aae132ee27):
  - Consumers: `checkRecord` (`tools/isswf-record-check-core.mjs:1129`), called by `tools/isswf-record-check.mjs`, `tools/isswf-plan-commit-guard-core.mjs:358-370` (holds a new record at commit with `newRecord: true`), `tools/isswf-record-new.mjs:272,371` and `tools/isswf-record-guard-core.mjs:46` (both without `newRecord`, so the rule does not apply there).
  - Existing guards and checks: `role-field-unfilled` (`tools/isswf-record-check-core.mjs:202-211`) and its tests (`tests/isswf-record-check.mjs:375-445`); `run-id-unfilled` (`tools/isswf-record-check-core.mjs:93-114`).
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`.
- Quality inventory: lint (oxlint) and dead code (Knip) run in `node tools/check-quality.mjs` and CI; tests as above; no build step; reuse the field helpers instead of duplicating a parser.
- Checks and expected evidence:
  - `node tests/isswf-record-check.mjs .` and `node tests/isswf-record-templates.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the new refusal cases, then the GREEN commit with the rule, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-record-check.mjs .\``, and the attempt's Method application report entry. Your own A001 must pass the new rule.
- Methodology considered:
  - isswf-writing: not selected: one template note and one doc sentence per language.
  - isswf-interview: not selected: the issue states the rule and the operator accepted it (Decisions 2026-12-20).
  - researcher: not selected: the defect and the code are known.
  - planner: not selected: one rule in one module.
  - design principles: not selected: no data shape or contract changes.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the RED cases come from the real leftover lines and every committed record must still pass.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the rule is a cheap local regression; write its failing cases first.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary or access changes.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → RED cases built from the real placeholder lines, and the repository-wide record check.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd and verification principles.

## Independent review

- Required: yes. The record check is a guard, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (selection-file default), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 981652136663f08c8493cda89ceea3aae132ee27
- Referenced input paths: `.factory/initiatives/I0117/plan.md`, `.factory/templates/attempt.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0117/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-record-check-core.mjs:85-211` and `1078-1185`, `tests/isswf-record-templates.mjs:20-120`, `tests/isswf-record-check.mjs:375-445`, `docs/en/operations.md:49-52`, all read at the target base.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout, confirmed at the target base.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0117-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0117/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: selection-file default for `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN commit and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), job branch `i0117-j001-a001` merged into `initiative/I0117`; the initiative's one pull request goes to `main` after its last job.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN and its attempt record on its branch. The coordinator moves the records to `main` and integrates.
- Concrete wait: none.
- Integration decision: covered by the operator's start of I0117; merge into `initiative/I0117` with `isswf-integrate` after a passing review. A `gate-tamper-flagged` refusal goes to the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
