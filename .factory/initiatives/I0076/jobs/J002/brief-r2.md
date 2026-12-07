# Job brief J002 / r2

## Identity and authorization

- Source: issue #469; operator 2026-12-07 ("J002 ok", "pues nada coordinador te quedas al frente para cerrar la I0076").
- Authorization: started; merge into `initiative/I0076` after a passing review and green checks. Risk MEDIUM.
- Target base: ad4d00512e8738c76906497e007ff9236c1cc5da (`initiative/I0076`, J001 integrated). Supersedes r1 (stale base).

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md): `isswf-director continue <runId>` resumes the recorded child session instead of relaunching from scratch.

## Scope

- In: a `continue` command in `tools/isswf-director.mjs` taking `--run <runId>`, `--task-file` and `--grant-file` (the new grant is recorded per continuation; no grant, no continuation).
  - The session id is recorded: `runState` exposes it from the stream (Claude: the `system`/`init` or `result` event's `session_id`; Pi: the `session` event's `id`), and a continuation writes it into its own `run.json` as `resumedFrom` plus `sessionId`.
  - Claude resumes with `claude -p --resume <sessionId> ...`; Pi with `pi -p --mode json --session <sessionId> ...`. Verify each flag against the installed host's `--help` and cite it in the attempt.
  - Same guards as `launch`: inventoried project matching the previous run's project, previous run `finished` and not alive, capacity lock and count, private run directory, `task.md` stored, `--dry-run`.
  - Refusals with stable codes: missing session id (`continue-session-missing`), unfinished run, project mismatch, host without resume support (none expected; if one, a clear limit code).
  - `piOutcome`: a resumed Pi stream may carry one `session` event of the resumed session; keep the cwd check.
  - Tests in `tests/isswf-director.mjs` with stubbed spawner and recorded streams; en/es `docs/*/operations.md` and the director SKILL.md.
- Out: question/answer pairing beyond what `launch --follow-up` already does (J004/J008 build on this); live host runs (J009).

## Checks

- `node tests/isswf-director.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`; record wall-clock times.
- Windows: paths and argv built with no shell; Windows-only live checks go to I0088.
