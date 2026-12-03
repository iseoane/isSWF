# Job brief J003 / r1

## Identity and authorization

- Source: I0077 J001 research recommendation J-B (jobs/J001/research-report.md); operator start 2026-12-03 ("Ok al j003").
- Authorization: implement, commit on the job branch, push it and open a PR. Merge stays with the operator. Risk MEDIUM (dispatch guard, both hosts).
- Target base: 649a564e99211542b3f9b25fc3cdecd30acf1d32.
- Correction budget: 2 cycles.

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-dispatch-guard-core.mjs` (`guardDispatch` returns `{ allow: true, note }`; extend it with the brief notes), its callers `hooks/register.tsx` (Claude, `workerNote` already surfaces a note) and `tools/isswf-dispatch-guard-pi-extension.mjs` (Pi) only as far as the note must reach the operator; a focused test; the dispatch guard section of `docs/en/operations.md` and `docs/es/operations.md`.
- Out: refusing dispatch on these conditions (observe mode only); changing `REVIEW.md` content; other guards.

## Grounding

- `tools/isswf-dispatch-guard-core.mjs:207` `checkBrief` already resolves and reads the brief path; `:266-284` `guardDispatch` already merges a parallel-limit note into `{ allow: true, note }`; combine notes rather than replace.
- `REVIEW.md:14-22` "Always needs a person" lists glob paths; read it from the project at dispatch, absent file means no note.
- Risk and correction budget wording in briefs: "Risk HIGH" and "Correction budget: 1"/"at most one correction round" (see I0070/jobs/J003/brief-r2.md). Parse leniently; an unparseable brief gives no note.

## Pending decisions

- None. If a scope path in the brief is too vague to match (e.g. "what the acceptance names"), give no note rather than guess.

## Methodology considered

- isswf-tdd: selected for the two note conditions and the clean case (cheap focused tests).
- isswf-writing: for the bilingual operations guide.

## Checks

- `node tests/<new-or-existing dispatch guard test>.mjs .`, `node tests/host-portability.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --tier job` (use `--allow-stale` only if the stale hashes predate the base, and record that).
