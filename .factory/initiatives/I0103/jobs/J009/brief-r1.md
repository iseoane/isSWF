# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J009, r1
- Source issue or request: Operator request of 2026-12-15 after J007 V003 (the Claude reviewer could not read a coordinator-made delta diff outside the handoff allowlist); operator approved adding J009.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j009` in its worktree only; no package installs; one live Claude reviewer probe through `isswf dispatch` is allowed for acceptance 3. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection, dispatched by the coordinator through `node tools/isswf-dispatch.mjs` run from the job worktree (the single route of J006).
- Coordinator-assigned ID; do not reuse it: I0103-J009-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-security, isswf-writing.

## Objective

- Observable outcome: `isswf-review-prepare prepare --since <previous reviewed candidate>` writes a delta diff (previous candidate..candidate, record paths excluded like the full diff) into the handoff, digest-bound and listed in the envelope, so a Claude unbound reviewer's per-file Read allowlist covers it and a delta review needs no coordinator-made file.
- Why this work is needed: J007 V003 ended inconclusive because the reviewer was refused the hand-made delta diff (J006 F10 per-file allowlist).
- Size: S.

## Scope and acceptance

- Included: `tools/isswf-review-prepare.mjs` and its core (`--since` option, validation that it is an ancestor of the candidate and descends from the base, delta diff file, envelope/digest entries, prompt line); the Claude reviewer allowlist derivation in `isswf dispatch` if it does not already take every envelope file; tests; the coordinator skill / host guide passage on delta reviews; en/es guides.
- Explicit exclusions: native Windows runs (J008); other review mechanics.
- Acceptance criteria:
  1. With `--since`, the handoff holds the delta diff, its sha256 is in the envelope and the digest, and the prompt lines name it; without `--since`, output is unchanged.
  2. `--since` that is not an ancestor of the candidate, or not a descendant of the base, is refused with a clear error; paths are handled with Windows semantics in tests.
  3. A live Claude reviewer through `isswf dispatch` reads the delta diff from a prepared handoff (recorded run id) while a file outside the handoff stays refused.
  4. Guides en/es describe delta reviews with `--since`; check-docs passes; job-tier verify passes.
- Checks and expected evidence: `node tests/isswf-review-prepare.mjs .` (or the existing test file for it), `node tests/isswf-dispatch.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd (RED then GREEN per criterion 1-2); isswf-security: the allowlist must not widen beyond envelope files; isswf-writing: guides en/es same meaning.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/tdd.md`, `.agents/skills/isswf-security/SKILL.md`, `.agents/skills/isswf-writing/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code, test and documentation standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `claude` selection (Opus, medium) through `isswf dispatch`, read-only, exact candidate from `isswf-review-prepare --host claude` with a dedicated `--out`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 825f56fe7d2eab5ffd73c7c615cf83807f3edc8f
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0103/jobs/J007/V003.md`, `.factory/initiatives/I0103/jobs/J006/V003.md` (F10)
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, dead code Knip; job-tier stamps passed on J006.
- Grounding: J007 V003 (delta diff refused); J006 A005 per-file Read allowlist.
- Pending decisions: None. If removing an item would weaken a refusal or needs a product choice, the worker stops and reports it.

## Dependencies and ownership

- Dependencies: J007 (merged into `initiative/I0103`).
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j009`, branch `i0103-j009`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json` (nan/glm5.3-flash, high).
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, two review rounds, one correction cycle.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
