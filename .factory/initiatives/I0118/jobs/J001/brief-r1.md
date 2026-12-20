# Job brief

## Identity and authorization

- Job ID and brief revision: I0118 J001, r1
- Source issue or request: `.factory/initiatives/I0118/plan.md`, J001; the I0114 proposal "review historical retrospective warnings in Claude Code and prevent the same backlog from filling Pi".
- Trusted authorization reference: the operator's "ok pues cuando acabes la 119 ponte con la 118" and "primero arranca el I0118" on 2026-12-20, recorded in the I0118 plan Decisions as the start of I0118, every job in plan order.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0118-j001-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch and integration into `initiative/I0118`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0118-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: when many closed initiatives lack their retrospective line, each pane shows one bounded warning instead of one line or card per initiative:
  - the Claude initiatives pane (`hooks/register.tsx`);
  - the Pi view, both the compact widget line and the fullscreen cards (`tools/isswf-initiatives-pi-extension.mjs`);
  - the director pane, per project (`tools/isswf-director-pane-core.mjs`).
  One or two pending initiatives still show by ID (and title where the pane shows titles today).
- Why this work is needed: a project adopted without `<state>/retrospective.json` counted every historical closure. The operator's Claude pane showed 16 warning lines from `agent-depot`. That project and this checkout now have a cutoff, but the panes still grow by one entry per pending initiative, and the Pi compact line lists every ID unbounded.
- Size: S, one bounded summary in three panes and their tests.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Shape of the summary. Use one rule in every pane:
    - With up to 2 pending initiatives, keep today's entries.
    - With 3 or more, show one warning: the count, the first 3 IDs in the snapshot's order, and `+k` for the rest. For example `⚠ 16 retrospective lines missing: I0045 I0046 I0047 +13`.
    - Follow the existing unopened line in the Pi widget (`UNOPENED_IDS = 3`, `renderLines` around 104-121) for the `+k` form.
  - Put the rule in one place both hosts already import, if one fits without a new dependency. For example, a small pure function next to `retrospectiveMissing` in `tools/isswf-plan-core.mjs`, which `hooks/register.tsx` already imports from. Otherwise state in the attempt why each pane keeps its own copy.
  - `hooks/register.tsx` around 1718: the summary line in `color="warning"`. Add es/en strings beside `retrospectiveMissing` (lines 122 and 179), for example `faltan N líneas de retrospectiva` and `N retrospective lines missing`.
  - `tools/isswf-initiatives-pi-extension.mjs`:
    - `renderLines`: the compact line bounded the same way.
    - Fullscreen cards around 247: one card for the summary instead of one per ID when there are 3 or more.
  - `tools/isswf-director-pane-core.mjs` around 489: per project, with 3 or more pending, one line with the count, IDs and `+k` instead of one line each. Keep one or two as today.
  - Unchanged:
    - `tools/isswf-snapshot-core.mjs`: `readSnapshot` and its `retrospectivePending` list keep their shape and content.
    - `isswf-status` output.
    - The plan commit guard.
    - `retrospectiveMissing` semantics: the cutoff and the accepted/skipped lines.
  - Tests, RED first:
    - `hooks/register.test.tsx`: next to 2352-2363, a snapshot with 4 pending gives one summary line in es and en. The existing one-item case stays.
    - `tests/isswf-initiatives-pi.mjs` or `tests/initiative-retrospective.mjs` (which holds the `renderLines` case at 207): the compact line with 5 pending is bounded, and the fullscreen cards give one card.
    - `tests/isswf-director.mjs`: a project with 3 or more pending gives one line.
    - Watch `tooling/quality/test-budgets.json`. Raise a budget only by the observed count and say so.
  - Docs, EN and ES, one sentence per place where each pane is described:
    - `docs/en/installation.md`: the Initiatives pane section (around 106-125) and the Pi view paragraph (around 58).
    - `docs/en/reference.md` line 253: the director panel.
    - Mirror each in `docs/es/`.
- Explicit exclusions:
  - No setup or cutoff change (that is J002).
  - No edit of another project's state.
  - No change to the Pi panel's width, colors or sections. That is separate operator feedback, not this job.
- Acceptance criteria:
  1. With 3 or more pending, each pane shows one warning with the count, at most 3 IDs and `+k`. With 1 or 2, each pane shows what it shows today.
  2. A pending initiative after the cutoff is still counted. An accepted or skipped retrospective is never counted. The unchanged `retrospectiveMissing` tests in `tests/initiative-retrospective.mjs` keep passing.
  3. `readSnapshot`'s `retrospectivePending`, `isswf-status` and the plan commit guard are unchanged. Their tests pass untouched.
  4. The new assertions fail before the change (RED) and pass after it (GREEN).
  5. `node tooling/quality/check-docs.mjs`, the format check, the hook tests and the job tier pass.
- Impact map: at base 09070978efc207ee79b3b1427312298cec19cca2.
  - Consumers of the change:
    - The Claude pane render in `hooks/register.tsx`.
    - `renderLines` and the fullscreen card builder in `tools/isswf-initiatives-pi-extension.mjs`.
    - The director line builder in `tools/isswf-director-pane-core.mjs`, also used by the Pi director widget.
  - Data sources, left unchanged:
    - `retrospectivePending` from `readSnapshot` (`tools/isswf-snapshot-core.mjs` ~484-511).
    - The per-initiative `retrospectivePending` from `isswf-status` portfolio (`tools/isswf-status.mjs` 331 and 413).
  - Existing guards and checks: `tests/initiative-retrospective.mjs`, `tests/isswf-initiatives-pi.mjs`, `tests/isswf-director.mjs`, `tests/director-split.mjs`, `hooks/register.test.tsx`, `.factory/verification.json` covers, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `UNOPENED_IDS` and the unopened line format, `clean` in each pane, `retrospectiveMissing` and `retrospectiveFrom` in `tools/isswf-plan-core.mjs`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: today each pane is tested with one pending initiative. This job adds the many-pending case.
  - Build: no build step.
  - Dead code: Knip runs in CI. Export only what a second module imports.
  - Duplicated logic: one shared summary function if both hosts can import it; see Included.
- Checks and expected evidence:
  - `node tests/initiative-retrospective.mjs .`.
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/isswf-director.mjs .`.
  - `node tests/director-split.mjs .`.
  - `node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .`. The installs are linked in the worktree; if the host binary is unavailable there, say so.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check <every touched code and test file>`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/<file>.mjs .\`` for one node test file that holds a new assertion, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per place and language.
  - isswf-interview: not selected: the operator accepted the I0114 proposal and started I0118 (Decisions 2026-12-20).
  - researcher: not selected: the cause and the render sites are grounded in the plan's Decisions.
  - planner: not selected: one bounded line in three panes.
  - design principles: selected: one rule shared across hosts instead of three copies.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: show the unchanged snapshot, status and guard, not only the new line.
  - isswf-debug: not selected: no defect cause to find.
  - isswf-tdd: selected: cheap pane-level regressions.
  - isswf-e2e: not selected: the pane tests drive the real render.
  - isswf-security: not selected: plan titles are already cleaned by each pane, and IDs come from directory names.
  - isswf-performance: not selected: fewer lines.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence:
  - `.agents/roles/references/design-principles.md` → where the shared rule lives.
  - `.agents/roles/references/verification-principles.md` → the unchanged-data assertions and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, and the design and verification principles.

## Independent review

- Required: yes. The panes are operator-facing surfaces in three places.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 09070978efc207ee79b3b1427312298cec19cca2
- Referenced input paths:
  - Records: `.factory/initiatives/I0118/plan.md`.
  - Pane code: `hooks/register.tsx`, `tools/isswf-initiatives-pi-extension.mjs`, `tools/isswf-director-pane-core.mjs`.
  - Data and rules: `tools/isswf-snapshot-core.mjs`, `tools/isswf-plan-core.mjs`, `tools/isswf-status.mjs`.
  - Tests: `hooks/register.test.tsx`, `tests/initiative-retrospective.mjs`, `tests/isswf-initiatives-pi.mjs`, `tests/isswf-director.mjs`.
  - Docs: `docs/en/installation.md`, `docs/es/installation.md`, `docs/en/reference.md`, `docs/es/reference.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0118/plan.md` at the checkpoint.
- Grounding or prior evidence: the render sites listed in Scope, read at `main` 09070978. The I0118 plan Decisions grounding on 2026-12-20.
- Pending decisions: None. The threshold (3 or more) and ID count (3) follow the existing unopened line. Any other choice needs the coordinator first.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: none.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0118-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0118/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0118-j001-a001`, integrated into `initiative/I0118`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0118` with `isswf-integrate` after a passing review. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
