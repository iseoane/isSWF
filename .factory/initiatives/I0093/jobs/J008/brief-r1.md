# Job brief J008 / r1

## Identity and authorization

- Source: I0093 coordinator friction 2026-12-08: changing `.github/workflows/quality.yml` (J003) made `.factory/verification.json` stale, and the coordinator learned the fix only from the verification commit guard's refusal. Operator 2026-12-08: fix it too ("y el 4 corrigelo tambien").
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW (coordinator reference, documentation only).
- Target base: `main` after J005 merges; checkpoint is that main commit.
- Size: S

## Objective

See the J008 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: the coordinator reference that covers writing a change (dispatch.md, brief.md or integration.md, whichever owns it): before committing a change to a file the verification manifest derives from (its `derivedFrom` paths, such as `tools/check-quality.mjs` and `.github/workflows/quality.yml`), run `node tools/isswf-verify.mjs --project <abs> --stale`, update the manifest's checks and hashes, and commit them together; link the canonical guard description in `docs/en/operations.md` instead of copying it. If the worker brief section lists scope paths, note there that a brief touching a `derivedFrom` path includes the manifest.
- Out: guard code; the manifest format.

## Checks

- `node tooling/quality/check-docs.mjs`, tests that enumerate skill references, `git diff --check <base> HEAD`; record wall-clock times.
