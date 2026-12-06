# Job brief J003 / r2

## Identity and authorization

- Source: operator chat 2026-12-03 ("la 1,2,3 pásalo a iniciativas"); start: operator 2026-12-05 "Adelante" to the agreed order, resumed 2026-12-06 ("pues adelante! sigamos con el plan marcado!").
- Authorization: implement, review and integrate this job; risk LOW (methodology text only).
- Target base: 81594774 at dispatch (the checkpoint line of the dispatch names the exact SHA).
- Revision: r2 replaces the r1 placeholder with a concrete design.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md): when an initiative closes, the coordinator proposes a short retrospective in one line, records a skip, and never runs one without the operator accepting.

## Design

- `.agents/skills/isswf-coordinator/SKILL.md`, rule "Initiative start": where it says to report to the operator when the initiative closes, add that the close report ends with one line proposing a short retrospective (`isswf-retrospective`) of that initiative, and that the coordinator runs it only after the operator accepts.
- State where the skip is recorded: when the operator declines or does not answer before the next work starts, the coordinator adds one line to the initiative's plan `## Decisions`: `Operator <date>: retrospective skipped at close.` (or `retrospective accepted`, with the record path once written).
- `.agents/skills/isswf-coordinator/references/review-dispatch.md`, the `isswf-retrospective` bullet: add "and proposed in one line at initiative close (see the skill's Initiative start rule)" so the two places agree.
- If `docs/en/operations.md` or another current guide describes initiative close, add one sentence there and its Spain-Spanish mirror in `docs/es/`; otherwise change no guide.
- Keep the wording short; do not restate the retrospective procedure.

## Scope

- In: the lines above.
- Out: running a retrospective; other jobs (J001 miss detection, J002, J004); tools or record templates.

## Methodology considered

- isswf-writing: selected (skill and guide text, agent audience for the skill).
- TDD: not selected (no executable behavior).

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <checkout> --tier job`; record wall-clock time.
