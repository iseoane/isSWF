# Job brief

## Identity and authorization

- Job ID and brief revision: I0123 J003, r1
- Source issue or request: `.factory/initiatives/I0123/plan.md`, J003; proposal P3 of `.factory/retrospectives/2026-12-22-i0122-i0111.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of I0123 and the acceptance of the wider read access.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. The worker edits and commits on branch `i0123-j003-a001` in its worktree only: no package installs, network, live model dispatches or push. The coordinator pushes and integrates into `initiative/I0123`.
- Operation ownership: `isswf-worker` on `claude` through `tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the review.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0123-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (query it with `projectPath` `/home/iseoane/Work/isSWF`).

## Objective

- Observable outcome: a bound reviewer can read, with the bound `content` tool, the files that the brief's `Impact map` names in backticks.
- Why this work is needed: reviewers were refused files that the brief itself names as affected, and had to report them as limits.
- Size: S, one more brief field in one allowlist, its tests, two guides and one phrase of a template.

## Scope and acceptance

- Impact map: read at the target base.
  - Code: `referencedInputs` and `reviewBindings` in `tools/git-evidence-bindings.mjs`. `reviewBindings` is the only caller of the parser, and `tools/isswf-dispatch-core.mjs` consumes the bindings.
  - Tests: `tests/isswf-dispatch.mjs`, the block "The brief's `Referenced input paths` join the content allowlist".
  - Guides: `docs/en/operations.md` and `docs/es/operations.md`, the paragraph about the bound `content` tool, which names the order of the list twice.
  - Text list: `tooling/quality/stale-statements.json`, for the replaced statements.
  - Template: `.factory/templates/review.md`, the note under `## Merge risk`, "with one line of evidence from the candidate" (J002 V001 F1). `tests/isswf-record-templates.mjs` reads the templates.
- Quality inventory:
  - Lint: oxlint and oxfmt in the job tier; no known gap in these files.
  - Tests: one block covers the referenced inputs, their order, the limit and the skipped values; none covers the impact map.
  - Build: none.
  - Dead code: Knip in the job tier; no new export.
  - Duplicated logic: one parser that takes the field label serves both fields.
- Included paths or behavior:
  1. The parser takes the field label. `reviewBindings` admits the paths of `Referenced input paths` first and those of `Impact map` next, both read from the brief at its checkpoint, before the consumers.
  2. The impact map paths pass the same checks: `contentPath`, a file at the base or the candidate, once each, and only in the room under the 64-path limit.
  3. Tests for the new field, in the existing block.
  4. Both guides describe the new field and the new order. Add each replaced statement to `tooling/quality/stale-statements.json`.
  5. The note of the review template says "from the candidate or, for unchanged parts, from an earlier round", as `.agents/skills/isswf-pr/references/risk-assessment.md` does. Only that phrase changes.
- Explicit exclusions: the limits; the unbound review; the consumers search; the brief template; any other template text; reading any path that neither field, the changed paths nor the consumers name.
- Acceptance criteria:
  1. An existing file named in backticks in the impact map, on its line or in a nested bullet, with or without a line suffix, is in the content allowlist after the referenced inputs and before the consumers.
  2. A directory, a missing or malformed value, a symbol name such as `reviewBindings` and a path named only in another field are not in the list.
  3. A map longer than the room under the limit fills it and never refuses the review or makes it unbound; a brief without the field gives the same list as before.
  4. The guides say this in both languages.
  5. The review template's merge risk note names the same evidence sources as the rubric.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-record-templates.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/git-evidence-bindings.mjs tests/isswf-dispatch.mjs`
  - `git diff --check`
  - The job tier on the final commit, outside this list.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit that fails because the impact map paths are missing, then the GREEN commit.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in one existing paragraph per language.
  - isswf-interview: not selected: the plan states the outcome and the operator accepted it (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the target code.
  - planner: not selected: one S job in one module.
  - design principles: not selected: no contract or boundary changes shape; one more source feeds an existing list.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: the cause is known and focused tests cover it.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: a cheap regression seam exists.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the operator accepted the wider read access; the paths are committed files of the reviewed repository and pass the existing validation, and the review checks that nothing else becomes readable.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: one existing warning.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` → the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile and each selected method and reference.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The tests cover criteria 1 to 3; the review judges that no other path becomes readable, and the texts. Its task lists the exact `gate-tamper` token of each flagged path.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): adccfc7055efccbe6b7f431b337a8f6d88653933
- Referenced input paths: `.factory/initiatives/I0123/plan.md`, `.factory/retrospectives/2026-12-22-i0122-i0111.md`, `tools/isswf-dispatch-core.mjs`, `tools/git-evidence.mjs`, `.factory/initiatives/I0123/jobs/J002/V001.md`, `.agents/skills/isswf-pr/references/risk-assessment.md`
- Grounding or prior evidence: the impact map; the same parser with the label `Impact map` finds 4 to 17 existing files in each recent brief.
- Pending decisions: None.
- Context gaps, when relevant: native Windows is not observed locally; CI runs the test there.

## Dependencies and ownership

- Dependencies: J002, integrated into `initiative/I0123`.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0123-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief; the worker owns `.factory/initiatives/I0123/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry under `claude` of the dispatch selection.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0123-j003-a001`, integrated into `initiative/I0123`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
