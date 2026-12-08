# Job brief J009 / r1

## Identity and authorization

- Source: operator 2026-12-08: after compaction the Claude coordinator dispatched `isswf:isswf-worker` (sonnet/medium) for I0093 J002-J007 although `.factory/project-setup.md` records the standing authorization that the worker and researcher always run as Pi children through `tools/isswf-pi-launch.mjs` on their `pi` selections; the dispatch guard accepted it. Operator: "deberia haber una guarda que valide lo configurado", "añadelo en esta iniciativa de correcciones".
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk MEDIUM (dispatch guard refusal on both hosts' paths).
- Target base: `main`; checkpoint is the main commit that adds this brief.
- Size: M

## Objective

See the J009 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: a machine-readable route choice in `.factory/dispatch-selection.json` (or the project's selection file in `.isswf/`), for example a `routes.claude` map naming `isswf-worker` and `isswf-researcher` as `pi-launch`; the Claude dispatch guard (`tools/isswf-dispatch-guard-core.mjs` and its Claude hook path) refuses an `Agent` dispatch of `isswf:isswf-worker` / `isswf-worker` (or researcher) when that route says `pi-launch`, naming the launcher command and the setting; `tools/isswf-pi-launch.mjs` keeps working for those roles; an absent route keeps today's behavior. Set the route for this repository's file. Setup skill (`.agents/skills/isswf-setup/SKILL.md`) records the route when the operator gives that authorization. Tests on Linux and Windows CI (unit tests with stubbed hosts are fine); docs en/es operations.md and the Claude host guide's Pi-launch section (`.agents/hosts/claude-code.md` is operator-reserved under `.agents/hosts/**` in REVIEW.md: the operator's start of this job is the approval; keep the edit to one sentence pointing to the setting).
- Out: Pi-host dispatch rules; changing model selections; grant semantics beyond refusing the mismatched route.

## Checks

- TDD. `node tests/isswf-dispatch-guard.mjs .` and the Pi-launch tests, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
