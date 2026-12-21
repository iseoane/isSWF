# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J003, r1
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J003. The operator reported that the Pi side panel lacks the Claude pane's tabs ("no tiene iniciaticas, Agentes y Archivos, como el de claude").
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20 (I0120 creation and start), and "haz el 120 y reprobamos todo cuando ya este todo hecho" on 2026-12-21, both recorded in the I0120 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0120-j003-a001` in its worktree only. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold the J001 and J002 changes; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: in browsing mode the Pi side panel (and its compact form) switches between an Initiatives tab and an Agents tab with one key, and each shows the information the Claude pane's tab of the same name shows, built from the same shared cores.
- Why this work is needed:
  - The Pi panel shows one list of cards (`panelCards`, `tools/isswf-initiatives-pi-extension.mjs` around 234-280): live subagents, then each initiative with its jobs' state, objective, blocker and next step. It has no tabs, no job sizes, no review rounds or records, and no agent usage.
  - The Claude pane (`hooks/register.tsx`, tabs around 1416-1610) builds its Agents tab from `resolveRunUsage`, `summarizeRuns`, `fallbackRole` and `countToolUses` in `tools/isswf-run-usage-core.mjs`, over the `runs` of each round entry of the snapshot from `tools/isswf-snapshot-core.mjs`. `addRunUsage(snapshot, options)` in the same core fills `run.usage` for a whole snapshot.
  - The Files tab is J004; this job leaves room for a third tab but does not add it.
- Size: M, two tabs over shared cores.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Tabs:
    - In browsing mode (F6), the `tab` key switches between Initiatives and Agents; outside browsing mode it is not consumed, so Pi's editor keeps it. The heading line names the current tab (for example `[Initiatives] Agents`) and the key. F7 and the existing arrow keys keep their behavior inside the current tab. Leaving browsing mode keeps the current tab.
    - Keep the J002 colors and width rule; tab names use `accent` for the current tab and `dim` for the other.
  - Initiatives tab, the same information as the Claude pane's Initiatives tab for each initiative the Pi panel already lists (live subagents stay at the top):
    - Job lines with the size after the ID and the state `isswf-status` derives (`in-progress`, `in-review`, `ready to integrate`, `completed`), as `docs/en/installation.md` "Job lines" describes. Use the snapshot's derived state; do not parse records again in the extension.
    - For jobs that are not completed, their review rounds (`R1`, `r2·R1`…) with each record's ID, result and, when known, model and effort and the review verdict, one line per record, colored by result (complete or passed → `success`; partial or changes requested → `warning`; failed, blocked or cancelled → `error`; running or no result → `dim`).
    - Completed jobs stay one line. The retrospective warning stays as it is.
    - Record detail lines that the Claude pane opens on selection (tokens, cost, duration) are out of scope: the Pi panel has no per-record selection.
  - Agents tab:
    - The coordinator row: this Pi session's own skill invocations and `.agents` reads, from the session's current branch entries (the extension already reads them in `latchFromBranch`). Map Pi `toolCall` blocks (`read` with `arguments.path`, `edit`/`write`) to the `{ tool, input }` shape `countToolUses` takes; if that mapping is not trivial, add a small Pi adapter to `tools/isswf-run-usage-core.mjs` with its own test instead of logic in the extension.
    - One accumulated row per delegated role over every run cited by the listed initiatives' round entries, with the run count, `profile k/n`, and the skills, references and host guides used, by name and count, as `summarizeRuns` returns them; `no reads` and `unknown` as the Claude pane shows them. Use `fallbackRole` for runs whose record gives no role.
    - Resolve usage with the shared core and a caller-owned cache, as the Claude pane does with `finishedRuns`, so finished runs are not read again on every draw. Resolve asynchronously in `draw`, never inside `render`. Keep every file read inside the project's state directory, the run index and the host transcript locations the core already uses.
  - No logic copied from `hooks/register.tsx` that a shared core can supply. When the Claude pane has logic the Pi panel needs and no core has it, move it to a core (`tools/isswf-run-usage-core.mjs` or `tools/isswf-plan-core.mjs`) and have both use it, with a test; report each move.
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs` (and the core's test file for any moved or added core function):
    - `tab` switches tabs only in browsing mode, and is not consumed outside it.
    - The Initiatives tab shows sizes, the derived states and a round with its records for a fixture initiative.
    - The Agents tab shows the coordinator row from fake branch entries and a role row with counts, `profile k/n`, `no reads` and `unknown` from fixture usages.
    - Existing panel tests still pass.
  - Docs, EN and ES: in "Initiatives in Pi", describe the two tabs and the key, and link to the Claude pane's tab descriptions for the shared meaning instead of copying them.
- Explicit exclusions:
  - No Files tab (J004). No AutoWakeUp change (J005). No change to the Claude pane's behavior; moving shared logic to a core keeps its output identical.
  - No record selection or per-record detail view in Pi.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .`, `node tests/initiative-retrospective.mjs .` and the test file of any changed core pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. The `tab` key switches the two tabs in browsing mode only.
  3. The Initiatives tab shows sizes, derived states and rounds with records for jobs that are not completed.
  4. The Agents tab shows the coordinator and one row per role from the shared usage core.
  5. No logic is copied from `hooks/register.tsx`; any shared piece moved to a core is used by both hosts and tested.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  7. The operator checks the panel in Pi once I0120's jobs are all integrated; the worker does not run Pi.
- Impact map: at base 37911130c5db263da7702d28c4f7ae1eb416911f.
  - Consumers of the change: `panelCards`, `mountPanel` and `draw` in `tools/isswf-initiatives-pi-extension.mjs`; any function moved to `tools/isswf-run-usage-core.mjs` or `tools/isswf-plan-core.mjs` and its callers in `hooks/register.tsx`.
  - Existing guards and checks: `tests/isswf-initiatives-pi.mjs`, `tests/initiative-retrospective.mjs`, the usage core's tests (find them from `.factory/verification.json`), `.factory/verification.json` check `isswf-initiatives-pi`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `addRunUsage`, `resolveRunUsage`, `summarizeRuns`, `fallbackRole`, `countToolUses` in `tools/isswf-run-usage-core.mjs`; the snapshot's jobs, rounds and entries from `tools/isswf-snapshot-core.mjs`; `latchFromBranch` in the extension; the J002 `tint` lines and `railWidth`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the panel's cards, colors and width are tested; tabs, rounds and agent usage in Pi are not. This job adds them.
  - Build: `hooks/register.tsx` has no separate build here; keep its imports valid if a core gains an export.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: the job of this brief is to avoid it; report anything left duplicated and why.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/initiative-retrospective.mjs .`.
  - The test file of any changed core.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` and `.tsx` file.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: a short section per language that links to the existing tab descriptions.
  - isswf-interview: not selected: the operator asked for parity with the Claude pane; the Claude pane's documented tabs define it.
  - researcher: not selected: the shared cores and the Claude pane's use of them were located.
  - planner: not selected: one file plus possible small core moves.
  - design principles: selected: shared logic goes to a core used by both hosts, not copied.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tab outputs must be checked against fixtures, and any core move must keep the Claude pane's output.
  - isswf-debug: not selected: no defect cause to find.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-e2e: not selected: the operator's final interactive check covers the live host (criterion 7).
  - isswf-security: selected: the Agents tab reads transcripts; keep reads inside the locations the shared core already allows and show commands nowhere.
  - isswf-performance: selected: usage is resolved in `draw` with a cache, never in `render`.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → the core-versus-extension decisions; `.agents/roles/references/verification-principles.md` → the RED/GREEN pair and fixture checks.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The tabs read run transcripts through the shared usage core and change the panel's key handling.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 37911130c5db263da7702d28c4f7ae1eb416911f
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`, `tools/isswf-run-usage-core.mjs`, `tools/isswf-snapshot-core.mjs`, `hooks/register.tsx` (read only).
  - Docs: `docs/en/installation.md` and `docs/es/installation.md` ("Initiatives pane" and "Initiatives in Pi").
  - The installed Pi release files under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/`, read only.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - The I0120 plan Decisions: the operator asked for the Claude pane's Initiatives, Agents and Files tabs in Pi ("no tiene iniciaticas, Agentes y Archivos, como el de claude"), and checks the panel once at the end of I0120.
  - The Claude pane's tab descriptions in `docs/en/installation.md` ("Initiatives pane": Initiatives tab, Job lines, Review rounds, Records, Agents tab, Observed reads and commands).
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows was not observed. Pi transcript locations come from the shared usage core, which already handles both platforms.

## Dependencies and ownership

- Dependencies: J002, integrated into `initiative/I0120` at 37911130.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0120/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the dispatch default effort.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j003-a001`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review. The operator checks the panel once at the end of I0120 (Decisions 2026-12-21). If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
