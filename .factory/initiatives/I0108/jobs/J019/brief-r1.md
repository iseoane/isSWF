# Job brief

## Identity and authorization

- Job ID and brief revision: I0108 J019, r1
- Source issue or request: `.factory/initiatives/I0108/plan.md`, J019 and Decisions of 2026-12-18 (and the J033 precedent, operator "3 B": a setup choice lives in a file under the state directory).
- Trusted authorization reference: operator 2026-12-18 in conversation ("arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos" and "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos"), recorded in the plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0108-j019` in its worktree only; no package installs from the network, no live model dispatches, no push. Coordinator: merge into `initiative/I0108` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (Opus medium, size M, through the task's Override line) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0108-J019-r1
- Memory and index: Engram project `isswf`; Codegraph available: yes (index of the primary checkout; confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.

## Objective

- Observable outcome: a target project records its visual surfaces (globs of the paths that render a web page, a desktop app or a terminal panel) and a capture route for each, or that it has none; when a candidate's changed paths match those globs, the attempt record must carry before and after captures (at the base and the candidate), `isswf-review-prepare` and the isswf-pr description flag a match without captures, and the reviewer assesses the captures under Spec; a project without the record, or that records none, is unaffected; no tool is installed implicitly; en/es docs; focused tests without model calls on Linux and Windows paths.
- Why this work is needed: the workflow review (plan Decisions, 2026-12-18) found that visible and aesthetic changes reach review and PRs with no observed evidence of how they look; today the PR guidance only says to use captures "when available".
- Objective (plan): In a target project with a visual surface (web, desktop app, terminal panel), a change with visible or aesthetic effects carries before and after captures as review and PR evidence
- Size: M, setup choice, brief and PR contract, review check, capture route per surface on both hosts.

## Scope and acceptance

- Included:
  - a setup record `<state>/visual-surfaces.json`, following the J033 precedent of an isSWF-owned file under the selected state directory: `{ "schemaVersion": 1, "surfaces": [ { "name": "<label>", "globs": ["<glob>", ...], "route": "<how captures are taken, for example a browser driver, a desktop driver or a terminal capture>" } ] }`, with `"surfaces": []` meaning the project has none; a small core that reads and validates it (refusing a malformed file with a clear code, never guessing) and matches changed paths against its globs, reusing the glob matcher of `tools/isswf-person-paths-core.mjs` (`matchPersonPaths`) instead of a third copy;
  - `.agents/skills/isswf-setup/SKILL.md`: one setup question that records the surfaces and routes, or none; it installs nothing and names the route only;
  - `.factory/templates/attempt.md`: a `Visual captures:` field (before and after capture locations per matched surface, or `not applicable: <reason>`), and the record-check rule only if it can be checked mechanically (the field filled when the candidate matches a surface);
  - `tools/isswf-review-prepare.mjs` / `tools/isswf-handoff.mjs`: the handoff and reviewer task state the matched surfaces and whether the attempt record carries captures, flagging a match without them;
  - `.agents/skills/isswf-coordinator/references/brief.md` (one rule: a brief whose scope touches a visual surface requires captures) and `.agents/roles/references/review.md` (the reviewer assesses the captures under Spec);
  - `.agents/skills/isswf-pr/SKILL.md`, `.agents/skills/isswf-pr/references/pr-description.md` and `.factory/templates/delivery.md`: a matched surface without captures is stated as missing evidence, not hidden;
  - `docs/en/operations.md`, `docs/es/operations.md` (and `docs/en/installation`/setup guide with its mirror only if setup choices are listed there); `.factory/verification.json`, `tooling/quality/test-budgets.json`, the quality runner, Knip entries and the package lists in `tools/factory-package.mjs` and `tests/release-package.mjs` for a new core or test.
- Explicit exclusions: no capture tool is installed, launched or required by isSWF itself (the route is a recorded instruction); this repository records no visual surfaces and gets no `visual-surfaces.json` (it has none); no change to the merge-risk floors (J015) or the integration gate; no change to persisted keys or record names other than the new field and file; other I0108 jobs.
- Acceptance criteria:
  1. A shared function reads `<state>/visual-surfaces.json` (missing means unaffected, `surfaces: []` means none, malformed refused with a distinct code) and returns, for a list of changed paths, each matched surface with its paths; POSIX and Windows path forms match the same way.
  2. The setup skill records the surfaces and routes or none, without installing anything.
  3. The attempt template has the `Visual captures:` field; a candidate that matches a surface without captures is flagged by `isswf-review-prepare` in the handoff and the task (and refused by record-check only if the rule is mechanical; state the choice).
  4. The coordinator brief reference, the reviewer reference and the isswf-pr description guidance each state their one rule; the reviewer assesses captures under Spec.
  5. A project with no record, or with `surfaces: []`, sees no change in handoff, task, record-check or PR guidance (tests show it).
  6. Focused tests cover the reader (missing, none, malformed, valid), matching in both path forms, the handoff flag with and without captures, and the unaffected project, without model calls.
  7. en/es docs describe the record, the field and the flag with the same meaning.
- Impact map (at base 1889b643cae2b595a2448602b9dc54adb14dfff4):
  - Consumers of the change: `tools/isswf-review-prepare.mjs` (`prepare`, `reviewTask`), `tools/isswf-handoff.mjs` (`reviewHandoff`), the record-check core (template rules), the isswf-setup skill, the isswf-pr skill and delivery template, the coordinator brief reference, the reviewer reference.
  - Existing guards and checks: the template rules in `tools/isswf-record-check-core.mjs` (`TEMPLATE_RULES`), the J015 floor lines in the handoff (keep them intact), `matchPersonPaths` (`tools/isswf-person-paths-core.mjs`).
  - Reusable helpers and contracts: the state directory resolution used by J033's allowlist file (find it with Codegraph: "allowed identities state file"), `matchPersonPaths`.
  - Tests: `tests/isswf-review-prepare.mjs`, `tests/isswf-record-check.mjs`, `tests/isswf-record-templates.mjs`, `tests/isswf-handoff.mjs`, `tests/coordinator-split.mjs`, `tests/release-package.mjs`.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI; no lint gap in the touched files.
  - Tests: no visual-surface coverage exists; this job adds it.
  - Build: no build step.
  - Dead code: Knip in CI; keep new exports used.
  - Duplicated logic: reuse the glob matcher and the state-file reading pattern; do not copy them.
- Reading map (lines at the target base; confirm them before editing): the paths of the impact map; J033's brief and its allowlist core for the state-file pattern; `.agents/skills/isswf-pr/SKILL.md` line 42 and `references/pr-description.md` line 33; `.factory/templates/delivery.md` lines 21-27; Engram project `isswf`, search "visual captures".
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .`, `node tests/isswf-record-templates.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/coordinator-split.mjs .`, `node tests/release-package.mjs .`, the new test if one is added (name its exact command in the attempt record), `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the change adds rules to agent instructions (setup, brief, reviewer, PR) and user docs; one rule per place, no duplicated contract.
  - isswf-interview: not selected: the operator accepted this acceptance text, recorded in the plan Decisions of 2026-12-18; the storage location follows the J033 decision.
  - researcher: not selected: trigger does not apply.
  - planner: not selected: the touched places are listed above.
  - design principles: not selected: trigger does not apply.
  - execution principles: not selected: trigger does not apply.
  - verification principles: selected: the unaffected-project case and the malformed record need negative controls.
  - isswf-debug: not selected: trigger does not apply.
  - isswf-tdd: selected: the reader, matcher and handoff flag have cheap local failing tests first.
  - isswf-e2e: not selected: isSWF records the route and takes no capture itself.
  - isswf-security: not selected: the record holds globs and route text only; no secret or authority.
  - isswf-performance: not selected: trigger does not apply.
  - isswf-observability: not selected: trigger does not apply.
  - isswf-handoff: not selected: the handoff gains a field; its generation steps are unchanged.
- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 1889b643cae2b595a2448602b9dc54adb14dfff4
- Referenced input paths: `.factory/initiatives/I0108/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None; base is the initiative tip after J024.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0108-j019`, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record at `.factory/initiatives/I0108/jobs/J019/A001.md` before it ends its turn.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude`: `opus` medium (size M), through the task's `Override: model=opus effort=medium` line.
- Delivery destination: `initiative/I0108`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the job branch; the coordinator merges.
- Integration decision: covered by the I0108 start once review passes and the job-tier stamp is on the head. The job runs alone: no other job starts until it is integrated (operator 2026-12-18).
