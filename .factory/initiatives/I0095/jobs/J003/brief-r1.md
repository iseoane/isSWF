# Job brief

## Identity and authorization

- Job ID and brief revision: I0095 J003, r1
- Source issue or request: I0095 plan; J001 findings in `jobs/J001/audit-findings.md`.
- Trusted authorization reference (operator conversation or record ID, or external path; if tracked in Git, full Git SHA): operator conversation 2026-12-12, "vamos con el 95 y luego el 94" (initiative start), and the operator's choice of items 1-4 and the reduced baseline, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; edits, commits, push of branch `i0095-unhobble`, PR to `main`, CI, and merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start (plan `## Decisions`). `.agents/hosts/**` needs a person under `REVIEW.md`; the initiative start is that approval. No reserved path is touched.
- Operation ownership: coordinator-owned Git/PR/CI. The coordinator writes the change itself: small text moves across instruction files, cheaper than briefing a worker. An independent Agent-tool reviewer judges it.
- Profile path and applicable skills: `.agents/roles/worker.md` (applied by the coordinator), `.agents/skills/isswf-writing/SKILL.md`.
- Coordinator-assigned ID; do not reuse it: I0095-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

- Observable outcome: the four J001 findings the operator chose are applied: (1) Claude children read a small child-facing file instead of the whole host guide; (2) dated run narratives leave the normative host text for an evidence record; (3) the coordinator's E2E trigger no longer says both "never universal" and "weigh for every task"; (4) `AGENTS.md` drops the closed I0061 J005 trial reference and keeps the timing request.
- Why this work is needed: every child start loaded the 42 KB host guide of which two sections apply; stale version narratives are read on every load; the contradiction and the closed reference cost attention.
- Size (XS/S/M/L) and one-line reason, copied from the plan (the plan is the source): M, several instruction files and their contract tests.

## Scope and acceptance

- Included paths or behavior: `agents/isswf-{worker,planner,researcher,reviewer}.md`, `.agents/hosts/claude-code.md`, new `.agents/hosts/claude-code-child.md` and `.agents/hosts/claude-code-evidence.md`, `.agents/hosts/claude-code-review-launch.md`, `.agents/skills/isswf-coordinator/SKILL.md` (E2E row), `skills/isswf-coordinator/SKILL.md` (Claude entry reads the child file), `AGENTS.md` line 32, and the contract tests that read the moved text.
- Explicit exclusions: Pi host guide and Pi profiles (not applicable: Pi children load their own profiles); no rule changes beyond moving text; historical fixture `tests/fixtures/coordinator-presplit/SKILL.txt` unchanged.
- Acceptance criteria: plan J003 acceptance: before/after comparison recorded per change; packaged text updated together (no en/es guide names the moved text); full check passes at the closing head. Every rule stays word-for-word, or as a one-line observed statement linking its evidence.
- Checks and expected evidence: `node tests/host-portability.mjs .`, `node tests/worker-methodology.mjs .`, `node tests/worker-method-evidence.mjs .`, `node tests/stale-statements.mjs .`, `node tests/release-package.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`; full `node tools/check-quality.mjs` at the closing head; J002 probe before/after.
- Selected methods and required evidence: no method selected.
- Methodology considered: isswf-writing selected (agent instructions); design principles not selected: no data shape or contract change, text moves only.
- Required engineering references and application evidence: none beyond the worker role.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes
- Criteria: Standards: no rule lost or weakened by the move (compare removed and added text); links and anchors resolve; tests still assert the same contracts. Spec: the four items above.
- Constraints: `isswf:isswf-reviewer`, model inherit, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities (`none` for round 1): round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c6ad500f8bc86ab52990d6b6bfd0f062f6613b1d
- Referenced input paths (relative paths resolve at the input checkpoint by default): `.factory/initiatives/I0095/plan.md`, `.factory/initiatives/I0095/jobs/J001/audit-findings.md`
- Grounding or prior evidence: `tools/isswf-ledger-core.mjs` parses check times from attempt records only, not `AGENTS.md` (item 4 safe); the J002 probe showed a child's `Read` loads the whole file even when told to read one section, so item 1 needs a separate file.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001 (completed), J002 baseline (taken before the change).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0095-unhobble`, branch `i0095-unhobble`.
- Coordinator owns the plan and this brief revision. The worker owns its attempt artifact.

## Execution and checkpoints

- Requested model and effort: coordinator (Opus 5.5) writes; reviewer inherits.
- Checkpoint cadence or stopping point: one candidate commit, then review.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0095-unhobble`.
- Finite cumulative actor/correction-call and cost limits: three review rounds, two correction cycles.
- Commit policy and required checkpoint evidence: commits authorized on the branch.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
