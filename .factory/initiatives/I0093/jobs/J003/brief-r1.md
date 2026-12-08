# Job brief J003 / r1

## Identity and authorization

- Source: I0079 J004 acceptance ("observe mode by default, enforce optional"), never implemented; operator 2026-12-08 ("si por favor").
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk MEDIUM (a blocking Stop hook can stall sessions: once-only and fail-open are required).
- Target base: `main`; checkpoint is the main commit that starts this job.
- Size: M

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-memory-use-core.mjs`, `tools/isswf-memory-use-claude-hook.mjs`, the Pi extension that reports non-use (find it from the core's callers), their tests; `docs/en/operations.md` and `docs/es/operations.md` (the Engram/Codegraph note section), `.agents/skills/isswf-setup/SKILL.md` (mention the mode next to the parallel-workers mode, without setting it). Read the mode with `git config --local --get isswf.memoryUseMode`; absent or invalid means `observe`. Claude Code enforce: Stop/SubagentStop output `{"decision":"block","reason":<note>}` once, honoring `stop_hook_active` and the existing once-per-session marker so it never loops. Linux and Windows behave the same.
- Out: changing which tools count as working or as a call; changing the default; setting the mode in this repository.

## Checks

- TDD: failing tests first for enforce output, once-only and fail-open. Focused tests of the changed modules, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
