# Job brief J004 / r2

## Identity and authorization

- Source: issue #471; J003 report option B' step 1 ([research-report.md](../J003/research-report.md), "S: question convention"); operator 2026-12-07 ("tu recomendacion", "pues nada coordinador te quedas al frente para cerrar la I0076").
- Authorization: started; merge into `initiative/I0076` after a passing review and green checks. Risk LOW.
- Target base: 4624f45386c53907af5c990cb5d190d605351d86 is the main close of J002; the code base is `initiative/I0076` with J001 and J002 integrated. Supersedes r1.

## Objective

See the J004 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: one fixed line in `buildPrompt` (`tools/isswf-director.mjs`), placed after the task block on both hosts, telling the child coordinator that when it needs an operator decision it ends its turn with the questions as a numbered list (`1. `, `2. `, ...) as the last lines of its reply, so `launch --follow-up` and `continue` can pair the answers. The line grants nothing and does not change `NO_AUTHORITY`.
  - Tests in `tests/isswf-director.mjs`: the line is present for Claude and Pi, in launch, follow-up and continue prompts.
  - The director skill (`.agents/skills/isswf-director/SKILL.md`) and `docs/en|es/operations.md` describe the convention in one sentence each; keep the Claude wrapper under its size limit.
- Out: `continue --answers-file` (J008); live runs (J009).

## Checks

- `node tests/isswf-director.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`; record wall-clock times.
