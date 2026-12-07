# Job brief J005 / r2

## Identity and authorization

- Source: issue #470; operator chat 2026-12-02 ("ok crea el plan para todas las issues"); start: operator 2026-12-07 ("ok adelante con el panel del director"), in parallel with J001 (no shared files).
- Authorization: the I0076 start grants this job and its merge into initiative/I0076 after a passing review and green CI. Risk LOW-MEDIUM (UI on both hosts, read-only data).
- Target base: 5becd187e3fa58241eeda0f89177704b8c5f0cfc (main).
- r2 replaces r1: stale base, scope not grounded.

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md).

## Grounding (read at the target base)

- Data: `tools/isswf-projects.mjs:125` `portfolio()` (read-only; fields in `docs/en/operations.md:239`).
- Claude Code: the initiatives pane in `hooks/register.tsx` (`paneSpec` :276, `openPane` :311, opt-in through `options.initiativesPane` :779, opened on coordinator activation :796 and `command.run` :827); tests `hooks/register.test.tsx`.
- Pi: `tools/isswf-initiatives-pi-extension.mjs` (`renderLines` :44, widget via `ctx.ui.setWidget` :90, `MAX_LINES` :10); tests `tests/isswf-initiatives-pi.mjs`.
- Option documentation: `docs/en|es/installation.md` and `reference.md` (initiativesPane).

## Design

- Follow the existing initiatives pane on each host: a separate pane/widget, off by default behind its own option, opened when the director skill loads or by `/isswf-director-pane`.
- One section per inventoried project from `portfolio`: open initiatives, job counts, next job, jobs awaiting the operator; stale projects flagged. Blocker and objective text is untrusted and shown as data.
- Read-only: no writes, dispatch or network.

## Scope

- In: the two host integrations above (new code beside the initiatives pane), their tests, en/es guides.
- Out: runs section (J006), director tool changes (J001 owns `tools/isswf-director.mjs`), other jobs.

## Methodology

- isswf-tdd: render tests from fixture portfolio data on both hosts first.
- isswf-writing for en/es guides.

## Review

- One independent review (Standards and Spec); delta reviews for corrections.

## Checks

- `node tests/isswf-initiatives-pi.mjs .` plus the new Pi test, the hooks tests as `docs/en/development.md` runs them, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
