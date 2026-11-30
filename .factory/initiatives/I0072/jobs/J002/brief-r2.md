# Job brief J002 / r2

Supersedes the [r1](brief-r1.md) placeholder.

## Identity and authorization

- Source: operator chat 2026-11-30 ("p2 ci solo cuando esté todo subido"); retrospective `.factory/retrospectives/2026-11-30-session-close.md` P2.
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (review coverage is a guard); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round.
- Target base: the `main` head after J001 merges (given in the dispatch).

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md).

## Design (decided by the coordinator)

- `tools/check-quality.mjs`: the `coverageResult` task reads `ISSWF_COVERAGE`. With `enforce`, a coverage refusal fails the run as today. Otherwise (unset, the local default) the refusal is printed as a warning naming the unreviewed commits, and the run does not fail on it. Any other value is a usage error. A coverage tool crash (no JSON, unexpected code) still fails in both modes.
- `.github/workflows/quality.yml`: add `types: [opened, synchronize, reopened, ready_for_review]` to `pull_request`, and set `ISSWF_COVERAGE: enforce` on the `check-quality` step when `github.event_name == 'push'` or the pull request is not a draft. Keep the rest of the workflow unchanged.
- Do not change `tools/isswf-handoff.mjs`, the push-time guard or `isswf-integrate`; they keep enforcing coverage.
- Docs EN/ES (`docs/en|es/development.md` quality checks, and wherever coverage in check-quality is described): where coverage is enforced (push guard, integrate, CI on ready PRs and main) and that local check-quality only warns.

## Scope

- In: `tools/check-quality.mjs`, `.github/workflows/quality.yml`, a focused test for the mode switch (extend an existing check-quality test if one exists), docs EN/ES, `.factory/verification.json` hashes if `isswf-verify --stale` requires.
- Out: the coverage algorithm and other guards.

## Checks

- Focused test: refusal with `enforce` fails, refusal unset warns and passes, bad value is a usage error, crash fails in both modes.
- check-docs, isswf-verify --stale, git diff --check, ESLint and Knip. Full check-quality once at the candidate (it should now pass locally before the review record is committed). Write A001 with "Candidate commit SHA:".

## Methodology considered

- isswf-tdd: selected for the mode switch. interview: declined (operator decided). security: declined (no new trust boundary; enforcement points unchanged).
