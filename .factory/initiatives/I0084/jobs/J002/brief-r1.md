# Job brief J002 / r1

## Identity and authorization

- Source: I0084 plan; operator start 2026-12-04 (first priority). The start grants implementation and merge after a passing review and green CI (REVIEW.md).
- Authorization: implement and commit on the job branch; the coordinator pushes, opens the PR and merges. Risk MEDIUM: `.github/workflows/**` is a person-approval path, covered by the initiative start.
- Target base: main at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md). The baseline is in [baseline.md](../J001/baseline.md).

## Scope

- In: `.github/workflows/quality.yml`. A first, fast job classifies the PR's changed paths. When every changed path is documentation (`docs/**`, `*.md` at the root, `GLOSSARY*.md`) or initiative records (`.factory/initiatives/**`, `.isswf/initiatives/**`), the heavy jobs are skipped and only `node tooling/quality/check-docs.mjs` and `git diff --check` run. Any other path runs everything, as now. The run must still conclude `success` on the exact head, because `tools/isswf-integrate.mjs` requires exact-head CI. Check `tools/isswf-ci-state.mjs` and the integrate tool and keep them working, including when the heavy jobs show as `skipped`. Update the EN/ES development guide ("Quality checks") and AGENTS.md's sentence "CI runs the full check on every pull request".
- Out: pushes to main (J003 decides that); the one-PR-per-initiative flow (J003); local check selection.

## Grounding

- `.github/workflows/quality.yml:1-45`: the triggers, concurrency, the portable job (`node tools/check-quality.mjs`, `ISSWF_COVERAGE`), and the ESLint and knip steps. The "Package and host discovery" job runs on ubuntu and windows.
- `docs/en/development.md:65` and `AGENTS.md:32` describe the current policy.
- No branch protection or rulesets on `main` (checked 2026-12-05), so skipped jobs block nothing on GitHub. The only consumers of CI state are the factory's own tools.
- Packaging changes (`package.json`, plugin manifests, `tools/**`) must never be classified as docs-only.

## Pending decisions

- None.

## Methodology considered

- A test for the path classifier, if it is extracted to a script (preferred: a small `tooling/quality/` script with a test, so it is not only workflow YAML).
- isswf-writing for the guides.

## Checks

- The new classifier test; `node tests/host-portability.mjs .`; `node tooling/quality/check-docs.mjs`; `git diff --check`; ESLint and knip with the CI commands (`tooling/quality/node_modules` is installed in the primary checkout; run `npm ci --prefix tooling/quality --ignore-scripts` in the worktree). Mind the per-test spawn budget.
