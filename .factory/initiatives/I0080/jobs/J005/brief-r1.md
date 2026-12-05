# Job brief J005 / r1

## Identity and authorization

- Source: I0080 plan, J005.
- Authorization: operator start of I0080 on 2026-12-05 ("adelante, coordinador te dejo al mando"); it grants all I0080 jobs and their integration after a passing review. The writer implements and commits on the job branch only. The coordinator integrates into `initiative/I0080` (opt-in initiative-branch flow), so there is no per-job PR.
- Target base: main at dispatch (full SHA in the dispatch prompt).
- Correction budget: 2 cycles.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See J005 in [plan.md](../../plan.md). A correction attempt's `Candidate commit SHA` may be an ancestor of the review candidate when every commit between them changes only that job's records. The record check and the plan commit guard then accept it, so the coordinator no longer makes an extra commit that copies the record-inclusive SHA.

## Scope

- In: `tools/isswf-record-check-core.mjs` (around lines 165-177, `review-candidate-mismatch` and `corrected`) and its tests. Update the record templates or guides only where they state the old rule; EN and ES together.
- Out: other record rules.

## Grounding

- Rejection seen on 2026-12-05: "candidate X is not the candidate of a round 3 correction attempt (A003.md); a merge after a correction needs its own chained delta round".
- The coverage chain already accepts records-only gaps. See `tools/isswf-handoff-coverage-core.mjs`, `chainsTo`, and reuse that predicate where it fits.

## Checks

- the focused tests of the changed tool;
- `node tooling/quality/check-docs.mjs` and `git diff --check`;
- ESLint and knip with the CI commands (`npm ci --prefix tooling/quality --ignore-scripts` first);
- `node tools/isswf-verify.mjs --project <worktree> --tier job` at the final code commit, which writes the job-tier stamp integration needs;
- `.factory/verification.json` covers and `tooling/quality/test-budgets.json` kept correct. Run no POSIX-only path handling, because the CI matrix runs windows.

## Methodology considered

- TDD: RED commit (failing behavioral test alone), then GREEN.
