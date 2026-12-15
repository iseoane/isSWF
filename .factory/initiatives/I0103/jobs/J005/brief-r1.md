# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J005, r1
- Source issue or request: I0102 pilot report and the operator start of I0103 (2026-12-14); operator request of 2026-12-15 to prepare J002-J005 in parallel.
- Trusted authorization reference: operator initiative start and reserved-path approval for J005 (release procedure and package-acquisition command guard), recorded in the plan's `## Decisions` (2026-12-14, "Apruebo ya los tres").
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j005` in its worktree only; no package installs by the worker (lockfile changes the coordinator or operator installs); no model calls. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch`), as in J001.
- Coordinator-assigned ID; do not reuse it: I0103-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-security.

## Objective

- Observable outcome: each isSWF release pins exact versions of acpx, pi-acp and claude-agent-acp; `isswf dispatch` runs those pinned copies (no `npx` cache adapter); the command guard allows installing exactly those versions; the release procedure updates them to the latest versions and blocks the release unless the delegation tests pass.
- Why this work is needed: operator decision (plan `## Decisions`, 2026-12-14); I0102 probe 8 showed acpx used a cached pi-acp 0.0.33 instead of the installed 0.0.36.
- Size: S.

## Scope and acceptance

- Included:
  - One pinned version list (single source) for acpx, pi-acp and claude-agent-acp, used by the package and by `tooling/host-tests/package.json` (today acpx `0.26.0` only, `:9`), with its lockfile.
  - `isswf dispatch` resolves acpx and each adapter's entry point from the pinned installation and passes the adapter explicitly to acpx (its `--agent` command, as J001 tests already do with `agentCommand`, `tools/isswf-dispatch-core.mjs:281-283`), so the run's `adapter` version in `result.json` equals the pin; a missing or mismatched pinned install is refused with a named code before launch.
  - `tools/isswf-command-core.mjs` package-acquisition rule (`PACKAGE_REASON` `:281`, `LOCKED_PREFIXES` `:309`, `packageAcquisition` `:376`): allow the install command for exactly the pinned versions, refuse any other version or package.
  - `.claude/skills/project-release/references/procedure.md`: a step that bumps the pins to the latest published versions, reinstalls, runs the delegation tests (`tests/isswf-dispatch.mjs` and the J002-J004 tests once merged) and blocks the release when they fail.
- Explicit exclusions: read-only (J002), evidence tools (J003), usage (J004), coordinator guides and old launchers (J006, J007); live Windows install (J008).
- Acceptance criteria:
  1. The pins live in one place; the package and `tooling/host-tests` use the same exact versions; a test fails when they differ.
  2. A dispatch with the pinned install runs the pinned adapter (stand-in check of the argv and of the resolved paths); with the pinned install missing or at another version it is refused before launch.
  3. The command guard allows the exact pinned install command and refuses another version, an unpinned package and a range; covered in `tests/isswf-command-guard.mjs` (or the command-core test that owns the rule).
  4. The release procedure contains the bump-and-test gate; the documented contract change adds the old package-acquisition statement to `tooling/quality/stale-statements.json`; bilingual guides that describe the allowed installs are updated in both languages.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, the command-guard tests, `node tests/stale-statements.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; this job touches packaging, so the coordinator runs the full check `node tools/check-quality.mjs` once on the merged head; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit for criteria 1-3 failing on behavior, then GREEN; the procedure text is wording-only (declared). isswf-security: the guard allowance cannot be widened to another package or version (abuse cases in the tests).
- Methodology considered: security selected (supply-chain boundary of an install allowance); design principles selected (single pin source); writing not selected as a separate role (procedure step is short; bilingual check enforced by `check-docs`).
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code and test standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4f7d154eb16be650d4f8f1145fe0d7156434d98b (`initiative/I0103` after J001).
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`, `.factory/initiatives/I0103/jobs/J001/brief-r1.md`, `.claude/skills/project-release/references/procedure.md`
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, no build step outside the release, dead code Knip, duplicated logic by review; `isswf-verify --stale` reported nothing stale on 2026-12-15.
- Grounding: `tooling/host-tests/package.json:9`; `package.json` (`files`, no runtime `dependencies` today); `tools/isswf-dispatch-core.mjs` acpx argv (280-288) and `agentCommand`; `tools/isswf-command-core.mjs` (281, 309, 376); release procedure (`## Resolve the candidate`, lines 12-18); I0102 probe 8.
- Pending decisions: how end users obtain the pinned copies (runtime `dependencies` of the package, or a pinned install prefix the command guard allows) is the worker's design choice within acceptance 1-3; the attempt record states it and its effect on `tests/platform-package.mjs`. If neither fits the package rules in `docs/installation.md`, the worker stops and reports it.

## Dependencies and ownership

- Dependencies: J001 (merged). Runs in parallel with J002-J004; edits `tools/isswf-dispatch-core.mjs` only where acpx and the adapter are resolved.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j005`, branch `i0103-j005`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges and resolves conflicts with the parallel jobs at merge time.
- Integration decision: covered by the initiative start and the reserved-path approval once review passes and the job-tier stamp is on the head.
