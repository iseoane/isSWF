# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J002, r1
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J002. The operator reported that the Pi side panel has no colors and is too narrow ("no hay colores, es demasiado estrecho").
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20 (I0120 creation and start), and the operator's "ok a tu propuesta" on 2026-12-21 approving the width rule, both recorded in the I0120 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0120-j002-a001` in its worktree only. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold the J001 change; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: the Pi side panel (and its compact form below the editor in narrow terminals) colors job states, blockers, warnings and running subagents with the active Pi theme, as the Claude pane does, and the side panel's width follows the approved rule instead of a fixed 32 columns.
- Why this work is needed:
  - `panelCards` (`tools/isswf-initiatives-pi-extension.mjs` around 213-250) returns plain strings. `mountPanel` (around 350-490) wraps and truncates them with no color.
  - The side panel's `HStack` entry uses `basis: RAIL_WIDTH` (`RAIL_WIDTH = 32`, around 320), which is too narrow to read on wide terminals.
  - Pi 1.10.0 exposes the active theme to extensions as `ctx.ui.theme` and as the second argument of a `setWidget` factory (`dist/core/extensions/types.d.ts` lines 119 and 205), with `theme.fg(color, text)` (`dist/modes/interactive/theme/theme.d.ts` line 69). The color names live in `theme-tokens`.
- Size: S, theme colors and one width rule.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Colors, from the active theme only (no fixed ANSI codes):
    - Confirm from the installed release's `theme-tokens` files that `success`, `warning`, `error`, `accent` and `dim` (or `muted` where `dim` is absent) are valid `ThemeColor` names, and report what you read.
    - Job state `completed` → `success`; a job or initiative with a blocker, and the `Blocker:` line → `error`; retrospective warnings, "unavailable" notices and the AutoWakeUp control line when it is not ON → `warning`; running subagents and the initiative heading line → `accent`; secondary text (objective, `Next:`, `Last:`, the key hint) → `dim`. If a mapping conflicts with how the Claude pane colors the same item (`hooks/register.tsx`), follow the Claude pane and report the difference.
    - Read the theme at render time, so a theme switch applies on the next render. When no theme is available (tests, an old host), render plain text as today.
    - Keep the content builder pure: `panelCards` may return colored segments or color tags that `mountPanel` maps through the theme; choose the simplest form and keep the existing tests' plain-text expectations valid when no theme is given.
  - Width counting:
    - Wrapping and truncation must count visible width, not escape codes. Use the kit's `wrapTextWithAnsi`, `truncateToWidth` and, if needed, `visibleWidth`, as the existing code does; confirm a colored line is never cut inside an escape sequence and is reset at its end.
    - `singleLine` must not strip the color escapes it is given.
  - Width rule, approved by the operator on 2026-12-21:
    - Side panel width = 30 % of the terminal columns, rounded, clamped to at least 40 and at most 64 columns.
    - The side panel still shows only at 140 columns or more (`WIDE`); below that the compact panel below the editor stays as it is.
    - Recompute on resize. If the kit's `HStack` takes only a fixed `basis`, update it on resize or render; report how.
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs` (it injects a fake `piTui`, a fake theme can be added the same way):
    - With a fake theme whose `fg` wraps text in a marker, a completed job, a blocker, a retrospective warning and a running subagent carry the expected color names.
    - Without a theme, the rendered lines are unchanged plain text.
    - The panel width is 42 at 140 columns, 64 at 250 columns, and the panel is hidden at 139 columns.
    - A colored line longer than the width is truncated to the visible width.
  - Docs, EN and ES: where the side panel is described (find it from `docs/en/installation.md` and its links, or the Pi guide), state that it uses the active theme's colors and the width rule. Keep it to one or two sentences.
- Explicit exclusions:
  - No tabs, no Files view and no new content: those are J003 and J004.
  - No change to AutoWakeUp behavior, the director widget, the launcher recognition (J001) or the Claude pane.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .` and `node tests/initiative-retrospective.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. States, blockers, warnings and running subagents use the theme colors listed above; without a theme the output is plain.
  3. Width follows the approved rule; the panel hides below 140 columns.
  4. Truncation and wrapping count visible width only.
  5. The attempt reports the theme color names read from the installed release and the color mapping applied, with any difference from the Claude pane.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  7. The operator looks at the panel in an interactive `pi` session after review; the coordinator records it. The worker does not run Pi.
- Impact map: at base c85da40030e3b6753ea035cd4ad066d10bfa078b.
  - Consumers of the change: `panelCards` and `mountPanel` in `tools/isswf-initiatives-pi-extension.mjs`, called from `draw` (`panel.update(..., panelCards(snapshot, plans, runs), control)`); `panelCards` is exported for tests.
  - Existing guards and checks: `tests/isswf-initiatives-pi.mjs`, `tests/initiative-retrospective.mjs`, `.factory/verification.json` check `isswf-initiatives-pi`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: the kit's `truncateToWidth` and `wrapTextWithAnsi`; `singleLine`; the Claude pane's color choices in `hooks/register.tsx`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched file.
  - Tests: the panel's plain rendering is tested; colors and width are not. This job adds them.
  - Build: no build step.
  - Dead code: Knip runs in CI. Export only what a test imports.
  - Duplicated logic: one color mapping, used by the side and compact panels.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/initiative-retrospective.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-initiatives-pi-extension.mjs tests/isswf-initiatives-pi.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one or two sentences per language.
  - isswf-interview: not selected: the operator approved the width rule (Decisions 2026-12-21); the colors follow the Claude pane.
  - researcher: not selected: the theme API was located in the installed release's type files.
  - planner: not selected: two small changes in one file.
  - design principles: not selected: no new structure.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the theme color names must be read from the installed release, not assumed.
  - isswf-debug: not selected: no defect cause to find.
  - isswf-tdd: selected: a cheap local regression.
  - isswf-e2e: not selected: an interactive Pi run is the operator's check (criterion 7).
  - isswf-security: not selected: no trust boundary changes; theme text is local.
  - isswf-performance: not selected: rendering stays proportional to the cached wrapped body.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the theme color evidence and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd and verification principles.

## Independent review

- Required: yes. Rendering with escape codes can break the layout of the operator's terminal.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): c85da40030e3b6753ea035cd4ad066d10bfa078b
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`, `hooks/register.tsx` (read only).
  - Docs: `docs/en/installation.md`, `docs/es/installation.md`, or the page that describes the side panel.
  - The installed Pi release files under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/`, read only.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - The I0120 plan Decisions, including the approved width rule.
  - The operator's screenshots of 2026-12-21: the panel shows under the managed launcher, plain and 32 columns wide on a terminal of about 250 columns.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows was not observed; the panel code has no platform branch.

## Dependencies and ownership

- Dependencies: J001, integrated into `initiative/I0120` at 68c68bce; the target base c85da400 also merges main with I0118 (PR #94).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0120/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j002-a001`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review and the operator's interactive check. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
