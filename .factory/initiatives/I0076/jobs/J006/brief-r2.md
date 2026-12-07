# Job brief J006 / r2

## Identity and authorization

- Source: issue #470; operator 2026-12-07 ("pues nada coordinador te quedas al frente para cerrar la I0076").
- Authorization: the I0076 start grants this job and its merge into `initiative/I0076` after a passing review and green checks. Risk LOW-MEDIUM (UI on both hosts, read-only; run results are untrusted text).
- Target base: `initiative/I0076` at 005108aef76b75a7ae3a4e3c493b7399546c9c32 (J001, J002, J004, J005, J008 integrated).
- r2 replaces r1: stale base and authorization, scope not grounded.

## Objective

See the J006 entry and acceptance in [plan.md](../../plan.md).

## Grounding (read at the target base)

- Run records: `tools/isswf-director.mjs` `directorState` (state dir, `ISSWF_DIRECTOR_STATE` in tests), `runState` (`runs/<id>/run.json`, `stream.jsonl`, `pidAlive`), `claudeOutcome`, `piOutcome`, `streamSessionId`, `status`/`list`. Docs: `docs/en|es/operations.md` director section.
- Pane data and lines: `tools/isswf-director-pane-core.mjs` (no Node imports; `readPortfolio`, `directorLines`).
- Claude Code: `hooks/register.tsx` `directorView` (cache by records generation), tests `hooks/register.test.tsx` (run with `claude plugin test .`; 3 failures exist at the base). Host API types: `/home/iseoane/.claude/dev-mods/d9c79ff9-7b95-4990-86f7-d89f71286d91/isswf-pane/.claude-plugin/types/claude-code/index.d.ts` (unversioned local copy).
- Pi: `tools/isswf-initiatives-pi-extension.mjs` director widget (`directorWidgetLines`), tests `tests/isswf-initiatives-pi.mjs`.

## Design constraints

- The Claude hook cannot run Node or check a process id. Share the stream parsing (terminal outcome, questions, last activity) through a no-Node core that both panes and `tools/isswf-director.mjs` use, so the panes and `isswf-director status` cannot disagree. Where a host cannot observe liveness, show what the records show (for example "no terminal event yet" with the last activity time) and say so in the docs; never claim a process is alive without evidence.
- "Waiting for operator": a finished run whose result ends with a numbered question list, by the same rule `launch --follow-up` and `continue --answers-file` use to pair answers.
- Refresh: re-read when a run's records change (for example a changed `run.json`/`stream.jsonl` size or mtime, or a director command run in the session), not on a fixed timer; keep reads bounded. If a host offers no change signal, state the limit.
- Result and question text is untrusted: clean control characters and bound length, as `directorLines` does.

## Scope

- In: a runs section in the Claude director pane and the Pi director widget; the shared no-Node run reader; tests with running, finished-with-questions, finished and failed fixture runs on both hosts (win32 paths simulated); en/es guides.
- Out: live relay or answering from the pane; director command changes beyond moving shared parsing; live runs (J009).

## Methodology

- isswf-tdd: render and reader tests first (RED commit, then GREEN commit), then docs.
- isswf-writing for the en/es guides.

## Checks

- `node tests/isswf-director.mjs .`, `node tests/isswf-initiatives-pi.mjs .`, `node tests/isswf-projects.mjs .`, `claude plugin test .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`; record wall-clock times.

## Review

- One independent review (Standards and Spec); delta reviews for corrections.
