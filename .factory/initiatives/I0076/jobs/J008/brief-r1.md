# Job brief J008 / r1

## Identity and authorization

- Source: issue #471; J003 report option B' ([research-report.md](../J003/research-report.md)); operator 2026-12-07 ("tu recomendacion", "pues nada coordinador te quedas al frente para cerrar la I0076").
- Authorization: started; merge into `initiative/I0076` after a passing review and green checks. Risk MEDIUM (operator text reaches a resumed session).
- Target base: `initiative/I0076` with J001, J002 and J004 integrated; checkpoint is the main commit that starts this job.

## Objective

See the J008 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `isswf-director continue --run <runId> --grant-file <file>` takes exactly one of `--task-file` (as today) or `--answers-file <file>`; both or neither is refused with a stable code.
  - With `--answers-file`, the resumed session's task is the previous run's numbered questions paired with the operator's numbered answers, built by the same pairing J001 uses for `launch --follow-up` (reuse that code; do not repeat the original task, since the resumed session already has it). The previous run must be finished and not truncated, as for `--follow-up`.
  - The answers file is not a grant: the grant file stays required and is recorded per continuation as today.
  - The J004 texts that say `continue` pairs answers (director skill, `docs/en|es/operations.md`, `QUESTION_CONVENTION`) become true; adjust their wording only if needed to describe the flag.
  - Tests in `tests/isswf-director.mjs` for Claude and Pi: paired prompt written to the run, refusal without grant, refusal with both or neither input, refusal for an unfinished or truncated previous run; win32 simulated.
- Out: live runs (J009); new pairing rules.

## Checks

- `node tests/isswf-director.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`; record wall-clock times.
