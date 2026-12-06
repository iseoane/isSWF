# Job brief J001 / r2

## Identity and authorization

- Source: I0082 plan, J001. Operator 2026-12-05 approved the initiative order ("Adelante") that includes I0082; starting an initiative grants all its jobs. r2 replaces the r1 placeholder with a concrete design (coordinator, 2026-12-06).
- Authorization:
  - The worker may edit the paths under Scope and commit on the job branch.
  - The coordinator pushes, opens the PR and merges after a passing review and green CI.
  - No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: `origin/main` at dispatch (full SHA in the dispatch prompt).
- Size: M. Correction budget: 2 cycles.
- Risk: LOW-MEDIUM. A false detection adds noise; the tool only proposes or appends records and never edits a review verdict.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

A tool detects misses from Git and CI data and records them as tool-detected miss blocks, so the retrospective no longer depends on the coordinator remembering to record them.

## Design

- New CLI `tools/isswf-misses.mjs detect --project <abs> --initiative <ID> [--runs <file.json>] [--write]`, with its logic in a `tools/isswf-misses-core.mjs` module that takes an injected `git(argv)` like `tools/isswf-handoff-coverage-core.mjs`.
- It reads every review record of the initiative (`<state>/initiatives/<ID>/jobs/*/V*.md`) with a pass verdict and its `Candidate commit SHA` and `Base commit SHA` lines, using the existing record parsers (`reviewCandidateOf`, `reviewBaseOf`).
- Three kinds, each named as in the retrospective template's `Kind` list:
  - `ci-only`: a CI run with conclusion `failure` whose head SHA is a passing review's candidate. Runs come from `--runs` (the JSON of `gh run list --json databaseId,headSha,conclusion,url,createdAt`) or, without it, from running that `gh` command; when `gh` is missing or fails, the tool reports that this kind was not checked instead of reporting no misses.
  - `revert`: a commit on `HEAD`'s history whose message contains `This reverts commit <sha>` for a commit inside a passing review's base..candidate range.
  - `uncovered-commit`: a commit `reviewCoverage` reports as uncovered for the initiative (reuse it; do not reimplement coverage).
- Output: JSON `{ ok, initiative, misses: [...], unchecked: [...] }` on stdout, each miss with kind, job, review ID, candidate, evidence (run URL, revert commit or uncovered commit) and the rendered miss block. The block follows `.factory/templates/retrospective.md` "Misses" fields, with `Observer and evidence: tool-detected (isswf-misses) …`; fields the tool cannot know are left for the coordinator.
- `--write` appends new blocks to `<state>/initiatives/<ID>/misses.md` (created with a one-line heading), skipping a miss whose kind and evidence already appear there. It never edits review or attempt records.

## Scope

- In: the two new tool files; a test file `tests/isswf-misses.mjs` with one positive case and one negative control for each kind (a passing run on a candidate, a revert of a commit outside every reviewed range, a fully covered range), plus `--write` idempotence and the `gh`-unavailable case; registration of the test where `tools/check-quality.mjs` lists tests and a budget in `tooling/quality/test-budgets.json`; a short section in `docs/en/operations.md` and `docs/es/operations.md`; a one-line pointer in `.agents/roles/references/retrospective.md` "Misses" and in the coordinator rule that records misses (`.agents/skills/isswf-coordinator/SKILL.md`, the line starting "When you observe a miss"); `.factory/verification.json` and any packaging allowlist that lists tool files.
- Out: J002-J004 scope; changing the retrospective template's fields; any automatic run of the tool from hooks or CI.

## Methodology considered

- TDD: selected (RED test commit before the GREEN tool commit).
- isswf-writing: selected for the docs and the two instruction lines.
- Design principles: selected (new tool contract); keep it to the design above.

## Checks

- `node tests/isswf-misses.mjs .`, `node tests/isswf-handoff-coverage.mjs .`
- `node tooling/quality/check-docs.mjs`, `git diff --check`
- `node tools/check-quality.mjs` (ESLint and Knip run when `tooling/quality/node_modules` exists; do not install)
- `node tools/isswf-verify.mjs --project <checkout> --tier job` on the clean tree
