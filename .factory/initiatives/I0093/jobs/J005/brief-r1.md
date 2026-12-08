# Job brief J005 / r1

## Identity and authorization

- Source: operator 2026-12-08: another project's coordinator did not know how to close an initiative after its last job ("no deberia estar entre las referencias del coordinador"); operator chose a J005 in I0093.
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW (coordinator skill reference, documentation only).
- Target base: `main`; checkpoint is the main commit that adds this brief.
- Size: S

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: a new `.agents/skills/isswf-coordinator/references/closing.md` with the ordered initiative close procedure for both integration flows (initiative-branch: `isswf-verify --tier initiative` on the initiative branch head, `isswf-integrate initiative`, then the last job by hand; per-job-pr: last job's PR merged, then by hand), covering: `isswf-verify --tier initiative --record <ID>` or a `ci` record with `runUrl`; the plan edit (`completed`, `Next step: None.`, a filled `### Evidence`); one commit holding only the plan and `close-verification.json`; the close report (open `## Proposals`, retrospective proposal and its `## Decisions` line). Link the canonical sources (`references/integration.md`, `docs/en/operations.md` plan commit guard close gate) instead of copying contracts. Add one trigger line in `.agents/skills/isswf-coordinator/SKILL.md` ("Before closing an initiative, read closing") and point `references/integration.md`'s "close that last job by hand" to it. Update any test or manifest that lists the coordinator references.
- Out: new executable machinery (a close command is a separate proposal); `.agents/roles/*.md`; REVIEW.md; feature-delivery.md.

## Checks

- `node tooling/quality/check-docs.mjs`, tests that enumerate skill references (find them), `git diff --check <base> HEAD`; record wall-clock times.
