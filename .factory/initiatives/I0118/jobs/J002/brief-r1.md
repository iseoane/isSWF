# Job brief

## Identity and authorization

- Job ID and brief revision: I0118 J002, r1
- Source issue or request: `.factory/initiatives/I0118/plan.md`, J002.
- Trusted authorization reference: the operator's "ok pues cuando acabes la 119 ponte con la 118" and "primero arranca el I0118" on 2026-12-20, recorded in the I0118 plan Decisions as the start of I0118, every job in plan order. The operator also said "adelante con la 118 y 120" on 2026-12-20.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0118-j002-a001` in its worktree only. No package installs, no live model dispatches, no push. No edit of another project's state or this checkout's `.factory/retrospective.json`.
  - Coordinator: push of the job branch and integration into `initiative/I0118`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0118-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold J001 yet; read J001's code in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skills `isswf-tdd` and `isswf-writing`.

## Objective

- Observable outcome:
  - Setup, in a project that already holds closed initiatives and has no `<state>/retrospective.json`, asks the operator for the first initiative number the retrospective rule applies to. It writes the file only from the operator's answer.
  - When the bounded retrospective summary from J001 shows (3 or more pending) and the project has no valid cutoff, the summary names the file that sets it.
- Why this work is needed:
  - Without the file, `retrospectiveFrom` (`tools/isswf-plan-core.mjs`) returns 0, so every historical closure counts as pending.
  - `agent-depot` showed 16 warnings until its operator set `from: 45` by hand.
  - `.agents/skills/isswf-setup/SKILL.md` does not mention the file.
- Size: S, setup guidance, one additive snapshot and status field, a hint in three panes.

## Scope and acceptance

- Included (at the target base, which holds J001's `retrospectiveSummary` and `retrospectiveSummaryText` in `tools/isswf-plan-core.mjs`; confirm before editing):
  - **Setup instruction.** `.agents/skills/isswf-setup/SKILL.md`, "Tracking and project checks", after the visual-surfaces paragraph: one paragraph.
    - When `<selected-state>/initiatives/` holds an initiative whose jobs are all `completed` and `<selected-state>/retrospective.json` is absent, ask once for the first initiative number the closing retrospective rule applies to.
    - Offer the next number after the highest existing initiative as the usual answer. With it no historical closure warns.
    - Write `{ "schemaVersion": 1, "from": <n> }` only after the operator answers. A "count every closure" answer writes nothing.
    - Never infer a number. Keep an existing file unless the operator asks to change it.
    - Link the definition in `docs/en/operations.md` (the `--next` paragraph, line 24).
  - **Snapshot field.**
    - `readSnapshot` in `tools/isswf-snapshot-core.mjs` (around 484) adds `retrospectiveCutoff`: the `from` value when the file sets a valid one, otherwise `null`.
    - The field is additive, so `schemaVersion` stays 1. `retrospectivePending` is unchanged.
    - Do this without reading the file twice.
  - **Portfolio field.** `tools/isswf-status.mjs` portfolio output (around 331 and 413, where the per-project `retrospectivePending` comes from) adds the same `retrospectiveCutoff` per project, so the director pane can use it. Other `isswf-status` output is unchanged.
  - **Panes.** When the bounded summary shows and `retrospectiveCutoff` is `null`, the summary ends with a short hint naming the file, for example `· set "from" in .factory/retrospective.json`. Use the project's actual state directory name (`.isswf` or `.factory`). Below the summary threshold, nothing changes.
    - The hint text lives once in `tools/isswf-plan-core.mjs`, beside `retrospectiveSummaryText`.
    - The Claude pane (`hooks/register.tsx`) has es/en strings.
    - The Pi compact line and fullscreen card (`tools/isswf-initiatives-pi-extension.mjs`): the compact line may wrap in Pi's own width cut; keep it one line.
    - The director pane line (`tools/isswf-director-pane-core.mjs`).
  - **Tests, RED first:**
    - `tests/initiative-retrospective.mjs`:
      - the snapshot field with the file present, malformed and absent;
      - the portfolio field;
      - the hint in the Pi compact line and the director line, with and without a cutoff.
    - `hooks/register.test.tsx`: the hint in es and en, and no hint with a cutoff.
    - Watch `tooling/quality/test-budgets.json`. Raise a budget only by the observed count and say so.
  - **Docs, EN and ES:**
    - `docs/en/operations.md` line 24: the new field, and that setup asks for the cutoff.
    - `docs/en/operations.md`, the snapshot paragraph (around 539-545): the field.
    - `docs/en/installation.md`:
      - the setup section that lists what setup records, around 149-155;
      - the retrospective warning bullet (around 111 at the target base): the hint.
    - Mirror each in `docs/es/`.
- Explicit exclusions:
  - No migration: no project's `retrospective.json` is written or changed by tools or tests outside temporary fixtures.
  - No change to `retrospectiveMissing`, the plan commit guard or the J001 threshold.
  - No setup automation in code: the setup change is instruction text.
- Acceptance criteria:
  1. The setup skill asks for and records the cutoff only from the operator's answer, and never infers it.
  2. `retrospectiveCutoff` is a number with a valid file and `null` otherwise, in the snapshot and the portfolio output. Existing fields are unchanged.
  3. With 3 or more pending and no cutoff, each pane's summary names the file. With a cutoff, or with fewer than 3 pending, each pane shows what J001 shows.
  4. The new assertions fail before the change (RED) and pass after it (GREEN).
  5. `node tooling/quality/check-docs.mjs`, the format check, the hook tests and the job tier pass.
- Impact map: at base 1a45e46e7b6bc072028949bc603ce7ecace67358 (main). The code under change is at the `initiative/I0118` tip in the worktree, which adds J001.
  - Consumers of the change:
    - `readSnapshot` callers: the Claude pane, the Pi view, `tools/isswf-snapshot.mjs`.
    - The `isswf-status` portfolio and the director pane core, also used by the Pi director widget.
    - The setup skill.
  - Existing guards and checks: `tests/initiative-retrospective.mjs`, `tests/isswf-initiatives-pi.mjs`, `tests/isswf-director.mjs`, `tests/director-split.mjs`, `tests/isswf-projects.mjs` (portfolio), `hooks/register.test.tsx`, `tooling/quality/test-budgets.json` and `node tooling/quality/check-docs.mjs`.
  - Reusable helpers and contracts: `retrospectiveFrom`, `retrospectiveSummary` and `retrospectiveSummaryText` (J001), and `readBounded` in the snapshot core.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the snapshot and portfolio have no cutoff field today. This job adds it and the hint cases.
  - Build: no build step.
  - Dead code: Knip runs in CI.
  - Duplicated logic: one hint text function shared by the panes.
- Checks and expected evidence:
  - `node tests/initiative-retrospective.mjs .`.
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/isswf-director.mjs .`.
  - `node tests/director-split.mjs .`.
  - `node tests/isswf-projects.mjs .`.
  - `node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check <every touched code and test file>`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence:
  - isswf-tdd: a test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/initiative-retrospective.mjs .\``.
  - isswf-writing: the setup paragraph is an agent instruction.
  - Report both in the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: selected: an agent-facing setup instruction.
  - isswf-interview: not selected: the operator accepted the I0114 proposal and started I0118.
  - researcher: not selected: grounded in the plan's Decisions.
  - planner: not selected: one field, one hint, one paragraph.
  - design principles: not selected: J001 placed the shared rule; this extends it.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: show existing snapshot and status fields unchanged.
  - isswf-debug: not selected: no defect cause to find.
  - isswf-tdd: selected: cheap local regressions.
  - isswf-e2e: not selected: pane tests drive the real render.
  - isswf-security: not selected: the file is already read through the bounded reader. Only a number is shown.
  - isswf-performance: not selected: the file is already read.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the unchanged-field assertions and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-writing and verification principles.

## Independent review

- Required: yes. A setup instruction, an output field and operator-facing panes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 1a45e46e7b6bc072028949bc603ce7ecace67358
- Referenced input paths:
  - Records and instructions: `.factory/initiatives/I0118/plan.md`, `.agents/skills/isswf-setup/SKILL.md`.
  - Code: `tools/isswf-plan-core.mjs`, `tools/isswf-snapshot-core.mjs`, `tools/isswf-status.mjs`, `hooks/register.tsx`, `tools/isswf-initiatives-pi-extension.mjs`, `tools/isswf-director-pane-core.mjs`.
  - Tests: `tests/initiative-retrospective.mjs`, `hooks/register.test.tsx`.
  - Docs: `docs/en/operations.md`, `docs/es/operations.md`, `docs/en/installation.md`, `docs/es/installation.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0118/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - J001 (V001 pass, merged at `initiative/I0118` 9974c4c2).
  - `retrospectiveFrom` and its readers: `tools/isswf-snapshot-core.mjs` 484 and `tools/isswf-status.mjs` 252, read at main 1a45e46e.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: none.

## Dependencies and ownership

- Dependencies: J001, completed and merged into `initiative/I0118`.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0118-j002-a001`, created with `tools/isswf-worktree.mjs prepare` from the `initiative/I0118` tip after main is merged in.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0118/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0118-j002-a001`, integrated into `initiative/I0118`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0118` with `isswf-integrate` after a passing review. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
