# Job brief

## Identity and authorization

- Job ID and brief revision: I0119 J002, r1
- Source issue or request: `.factory/initiatives/I0119/plan.md`, J002; retrospective `.factory/retrospectives/2026-12-20-i0117-i0114.md`, proposal R2.
- Trusted authorization reference: the operator's "Ok 119" on 2026-12-20, recorded in the I0119 plan Decisions as the start of I0119, every job in plan order.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0119-j002-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch and integration into `initiative/I0119`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0119-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: when `isswf-review-prepare prepare` runs for a candidate that no job-tier verification stamp covers, its printed JSON carries a `warnings` entry, and stderr the same `warning:` line. The entry names the candidate, the stamp store's answer (`unstamped` or `unreadable`) and the command to run (`isswf-verify --tier job` on the candidate, before the last review round). A stamped candidate produces no such entry. Preparation never refuses for it.
- Why this work is needed: the rule "run `isswf-verify --tier job` on the candidate before preparing the last review round" exists only in prose (`.agents/skills/isswf-coordinator/references/review-dispatch.md:66`). In I0117 and I0114 the coordinator skipped it, and a fix forced by the job tier landed after the last review. The tool already knows the answer: `handoffFloors` (`tools/isswf-handoff.mjs`, around 191-208) reads the stamp store through `stampState` and adds a `verification:high` floor with source `no-stamp`. That floor sits only inside the handoff JSON and the record's floor line, where the coordinator does not look before dispatching.
- Size: S, one report in isswf-review-prepare and its test.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-review-prepare.mjs`, around `run`/`prepare` (`reviewHandoff` call near line 652, result near 717-745):
    - Derive the warning from the floors `reviewHandoff` already returns (`riskFloors.floors`, the entry with `source: 'no-stamp'`). Do not read the stamp store a second time.
    - Return it in the same `warnings` array as `checkoutWarning`, so both can appear. The existing CLI loop (near line 850) prints each entry on stderr.
    - Keep the message in English and give one short reason: a fix the job tier forces should land inside the reviewed range.
  - The handoff: it already reports the fact as the `no-stamp` floor in `riskFloors` (with its reason). Leave the floor, its reason text and the floor line unchanged; the plan's "in the handoff" is met by that existing floor. State this in the attempt.
  - `tests/isswf-review-prepare.mjs`:
    - An unstamped candidate (the existing floor case, around 1766-1836, or the first prepare) gets exactly one stamp warning naming `isswf-verify --tier job`, also on stderr, with `ok: true`.
    - A stamped candidate gets no stamp warning. To write a valid stamp, reuse how an existing test does it (`grep -n verification-stamps tests/*.mjs`, for example `tests/isswf-integrate.mjs` or `tests/isswf-verify.mjs`), or run `isswf-verify --tier job` in the fixture if that is cheaper. Watch the spawn budget in `tooling/quality/test-budgets.json`: raise it only by the observed count and say so.
    - RED first.
  - `docs/en/operations.md` and `docs/es/operations.md`, the `isswf-review-prepare` paragraph (line 354): where the `warnings` of a reused worktree are described, add that a candidate with no job-tier stamp also yields a warning naming `isswf-verify --tier job`, and that preparation goes on. Mirror it in Spanish.
  - `.agents/skills/isswf-coordinator/references/review-dispatch.md:66`: add that `isswf-review-prepare` warns when the stamp is missing. One clause, no new rule.
- Explicit exclusions:
  - No refusal, no exit-code change, no new floor, no change to the floor reason or line format, no change to `isswf-handoff review` or `isswf-verify`.
  - No running of the job tier from inside prepare.
- Acceptance criteria:
  1. `node tests/isswf-review-prepare.mjs .` covers the unstamped and stamped cases. The new assertion fails before the change (RED) and passes after it (GREEN).
  2. Preparation of an unstamped candidate still returns `ok: true` and creates the record.
  3. Windows: the message is plain text with no path quoting; the stamp store is read by the existing `stampState`. Linux and Windows CI run the test.
  4. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
- Impact map: at base a28c5889ff1f027e626c1b942cc19396285918bc.
  - Consumers of the change: the `prepare` result of `tools/isswf-review-prepare.mjs` (read by the coordinator on Claude Code and Pi alike, and by the CLI's stderr loop). `reviewHandoff` in `tools/isswf-handoff.mjs` returns `riskFloors` unchanged.
  - Existing guards and checks: `tests/isswf-review-prepare.mjs` (warnings asserts at 568, 677, 699-700; floors at 1766-1836); `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `checkoutWarning` and the `warnings` array, `riskFloors` from `tools/isswf-risk-floor-core.mjs` (source `no-stamp`), `stampState` in `tools/isswf-handoff.mjs`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: `tests/isswf-review-prepare.mjs` asserts the `no-stamp` floor but no warning and has no stamped case. This job adds both.
  - Build: no build step.
  - Dead code: Knip runs in CI. Add no new export.
  - Duplicated logic: derive from the returned floors; do not re-read the store.
- Checks and expected evidence:
  - `node tests/isswf-review-prepare.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-review-prepare.mjs tests/isswf-review-prepare.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-review-prepare.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per language plus one clause.
  - isswf-interview: not selected: the operator accepted R2 and started I0119 (Decisions 2026-12-20).
  - researcher: not selected: the floor and its source were read at the base (Objective).
  - planner: not selected: one report.
  - design principles: not selected: the trigger does not apply; an existing output field is reused.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the stamped case must be a real stamp the store accepts, not a mocked floor.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap local regression on the prepare output.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: not selected: no trust boundary changes; the output only reports.
  - isswf-performance: not selected: no new store read.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the stamped case and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd and verification principles.

## Independent review

- Required: yes. `isswf-review-prepare` is a check tool, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): a28c5889ff1f027e626c1b942cc19396285918bc
- Referenced input paths: `.factory/initiatives/I0119/plan.md`, `.factory/retrospectives/2026-12-20-i0117-i0114.md`, `tools/isswf-review-prepare.mjs`, `tools/isswf-handoff.mjs`, `tools/isswf-risk-floor-core.mjs`, `tests/isswf-review-prepare.mjs`, `docs/en/operations.md`, `docs/es/operations.md`, `.agents/skills/isswf-coordinator/references/review-dispatch.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0119/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-risk-floor-core.mjs:81-86` (the `no-stamp` floor), `tools/isswf-handoff.mjs` `stampState` and `handoffFloors`, `tools/isswf-review-prepare.mjs:385-395` (`checkoutWarning`), 732 and 850, read at `main` 5d4b0934 (same content at the target base).
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: none known.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0119-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0119/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0119-j002-a001`, integrated into `initiative/I0119`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0119` with `isswf-integrate` and `--gate-tamper-approved` (operator approval, Decisions 2026-12-20) after a passing review.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
