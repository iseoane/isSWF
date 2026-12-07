# Job brief J001 / r2

## Identity and authorization

- Source: issue #469 item 2; operator chat 2026-12-02 ("ok crea el plan para todas las issues"); start: operator 2026-12-07 ("dale!").
- Authorization: the I0076 start grants this job and its merge into initiative/I0076 after a passing review and green CI. Risk LOW-MEDIUM (operator text handling).
- Target base: 9eb7e21fcf5a28bcdd28d59d483394551aa252ac (main).
- r2 replaces r1: r1's base was stale and its scope was not grounded in the code.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Grounding (read at the target base)

- `tools/isswf-director.mjs:103` `buildPrompt` fences the grant and task; `:151` `launch` reads `--task-file`/`--grant-file`, records `run.json` with only `taskSha256` (`:183`) and writes `prompt.md` (`:176`), not the task alone.
- `:255` `runState` returns a finished run's `result` (clipped at `MAX_RESULT_CHARS`, `:212`) for both hosts.
- `:299` `SPECS.launch` lists the accepted flags.
- Director skill `.agents/skills/isswf-director/SKILL.md:35-36` (launch, status); guide `docs/en|es/operations.md` "Handing a task to a project's coordinator".
- Tests: `tests/isswf-director.mjs` (fixtures `fixtureRun`, `claudeResult`, `piMessage`; run.json keys asserted at `:124`).

## Design (coordinator decision, recorded in the plan)

- `launch --follow-up <runId>`: the previous run must be `finished`, untruncated, in the same project. The task file holds the operator's answers verbatim.
- New runs also store `task.md` (the task as given, private mode). A follow-up of a run without `task.md` is refused (`follow-up-task-missing`).
- The follow-up task is: the original task, then for each numbered question of the previous result (lines starting `N.` or `N)`) the question quoted and the answer whose line starts with the same number, verbatim; questions without an answer are listed as unanswered; answer text not matched to a question is kept verbatim in its own block. Every block is fenced as operator or untrusted text, as `buildPrompt` does.
- Grant, inventory, capacity lock and run recording stay as for a fresh launch.

## Scope

- In: `tools/isswf-director.mjs`, `tests/isswf-director.mjs`, the director skill, `docs/en|es/operations.md` director section.
- Out: session resume (J002), `status` changes, grants and capacity logic, other jobs.

## Methodology

- isswf-tdd: RED test with numbered questions and bare answers (Claude and Pi results), then GREEN.
- isswf-writing for skill and en/es guide.

## Review

- One independent review (Standards and Spec); delta reviews for corrections.

## Checks

- `node tests/isswf-director.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, job-tier verify.
