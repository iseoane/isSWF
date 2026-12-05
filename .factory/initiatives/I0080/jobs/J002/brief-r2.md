# Job brief J002 / r2

## Identity and authorization

- Source: I0080 plan, J002. The operator started I0080 on 2026-12-05 and approved the J001 design map as proposed on 2026-12-05 (plan Decisions).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator integrates the job into `initiative/I0080` after a passing review and a job-tier stamp (opt-in initiative-branch flow).
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: `origin/initiative/I0080` at dispatch (full SHA in the dispatch prompt). First merge `origin/main` into the job branch with a merge commit: main holds the I0084 J005 subsection "Initiative-branch integration (opt-in)" in the coordinator SKILL.md, which the split must place too.
- Correction budget: 2 cycles.
- Risk: MEDIUM. A rule moved to a reference that a stage never opens stops applying.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.
- Supersedes brief-r1.md (a placeholder).

## Objective

Split `.agents/skills/isswf-coordinator/SKILL.md` into a backbone plus stage references exactly as [design-map.md](../J001/design-map.md) assigns, with no rule lost. See J002 in [plan.md](../../plan.md).

## Scope

- In:
  - `SKILL.md` becomes the backbone. It keeps the stage sequence, authorization boundaries, pre-dispatch refusal conditions, the on-demand reading rule, the trigger table, version advisory and the cross-stage one-sentence rules the map keeps in the backbone. At each stage point it holds a "Before X, read `references/<name>.md`" line.
  - New `references/planning.md`, `records.md`, `brief.md`, `dispatch.md`, `review-dispatch.md`, `integration.md`, `recovery.md` and `issues.md` under `.agents/skills/isswf-coordinator/`. The I0084 initiative-branch subsection goes to `integration.md`, with any one-sentence rule the map pattern keeps in the backbone.
  - External anchors the map lists (host guides, isswf-setup, tests) keep resolving. Keep a stub heading where a moved section's anchor is linked from elsewhere, or update the links.
  - Tests that assert SKILL.md text point at the backbone plus references.
  - A rule-preservation check: a test that fails if a rule sentence from the pre-split SKILL.md (at the merge base you split from) is missing from the backbone plus references, unless it is listed as intentionally removed. Register it in `.factory/verification.json` covers and `tooling/quality/test-budgets.json`.
  - Packaging: `tools/factory-package.mjs` and `tools/build-release.mjs` ship `references/*.md`. Verify, and fix if not.
  - The thin Claude skill entry under `skills/` and the Pi entry, if they need the reference paths.
- Out: rewording rules (move text, do not rewrite it, except linking sentences); J003's initiative-start rule; the director skill (I0076 J007).

## Grounding

- [design-map.md](../J001/design-map.md): sections 2 (references and triggers), the rule table, and the risks in its last section (anchors, tests that read SKILL.md, packaging, name collision).
- `.agents/skills/isswf-coordinator/references/version-advisory.md`: the existing reference pattern.
- `docs/en/architecture.md` for tool ownership.

## Pending decisions

- None. If the map assigns a rule ambiguously, keep it in the backbone and list it in the attempt record.

## Methodology considered

- isswf-writing (agent audience): selected.
- TDD: selected for the rule-preservation check (RED: the check fails on a deliberately dropped rule).

## Checks

- The rule-preservation test; the tests the map lists that read SKILL.md text; `node tests/host-portability.mjs .`; `node tests/release-package.mjs .`.
- `node tooling/quality/check-docs.mjs`; `git diff --check`; ESLint and knip with the CI commands.
- `node tools/check-quality.mjs` (this touches packaging).
- `node tools/isswf-verify.mjs --tier job` on the clean final code head (writes the stamp).
- Windows: no POSIX-only path handling; both hosts load references through their native skill reading.
- Report words of the backbone and of each reference in the attempt record.
