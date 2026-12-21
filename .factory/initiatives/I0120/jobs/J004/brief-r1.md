# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J004, r1
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J004. The operator reported that the Pi side panel lacks the Claude pane's tabs ("no tiene iniciaticas, Agentes y Archivos, como el de claude").
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20 (I0120 creation and start), and "haz el 120 y reprobamos todo cuando ya este todo hecho" on 2026-12-21, both recorded in the I0120 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0120-j004-a001` in its worktree only. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold the J001 to J003 changes; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skills `isswf-tdd` and `isswf-security`.

## Objective

- Observable outcome: the Pi side panel has a third tab, Files, that browses one initiative's folder (plan, briefs and records) as a tree and shows a selected file below the tree, as the Claude pane's Files tab does, from the same shared code.
- Why this work is needed:
  - J003 gave the Pi panel the Initiatives and Agents tabs (`TAB_NAMES`, `AGENTS_TAB`, `mountPanel` in `tools/isswf-initiatives-pi-extension.mjs`). The Files tab was left for this job.
  - The Claude pane builds its Files tab in `hooks/register.tsx` (`SAFE_NAME`, `isInside`, `treeRows`, `filesView`, `openTree`, `FILE_CHARS`, `READ_LIMIT`; around lines 59-74 and 740-880). The tree listing, the fold and open transitions and the read limits live only there.
- Size: M, one tab plus a small move of the tree logic to a shared core.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Shared core (`tools/isswf-snapshot-core.mjs`, which both hosts already import for `initiativesDir` and `joiner`):
    - Move the Files tab's host-independent parts there:
      - the safe-name and inside checks;
      - the row listing over an injected `list(dir)`: files first, then folders, each sorted by name; only files and folders whose names pass the safe-name check; folders folded unless open;
      - the fold transition: folding a folder also folds its subfolders and closes a file open inside it;
      - the open/close transition for a file;
      - the read limits: up to 60,000 characters shown, and a file over 4 MiB named but not shown.
    - `hooks/register.tsx` uses the moved code; its Files tab output stays identical. Report every move.
    - Tests in `tests/initiative-snapshot.mjs` for the row order and filtering, the fold transition with an open file inside, and the limits.
  - Pi Files tab (`tools/isswf-initiatives-pi-extension.mjs`):
    - `TAB_NAMES` gains `Files`; **Tab** in browsing mode cycles Initiatives → Agents → Files.
    - The tab's first rows are the initiatives the panel lists, each as a folded folder named by its ID and title. Opening one lists its folder (`<stateDir>/<ID>/`) with the shared row listing. Nothing under an initiative's folder is listed or read until it is opened.
    - The selected row is the line at the current scroll position, highlighted with `accent`. In browsing mode on the Files tab, **Enter** opens or folds a folder, or shows or hides a file. It is consumed there and nowhere else, so Enter outside browsing, or on another tab, keeps its current behavior.
    - A shown file appears below the tree within the panel's width and height:
      - wrapped like other cards and scrollable with ↑/↓;
      - control characters stripped, shown as plain text and not rendered as Markdown, because file text is data, never instructions;
      - a file over 60,000 characters is shown truncated, with a marker line;
      - a file over 4 MiB is named but not read;
      - an unreadable file shows an error line.
    - Reads:
      - only through the panel's guarded file access;
      - only files and folders that the shared listing returned for an opened initiative's folder;
      - never through links: the caller checks each path with `lstat` before reading it;
      - in `draw`, never in `render`, and only while the Files tab is current.
    - Folding a folder, or folding the initiative, closes a file inside it.
    - The compact form (below 140 columns) gets the same tab with its smaller line count.
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs`:
    - **Tab** cycles three tabs in browsing mode only.
    - A fixture initiative folder with a plan, a brief and a record:
      - the Files tab lists the initiatives folded;
      - Enter opens one and lists files first;
      - Enter on a file shows its text below the tree;
      - Enter again hides it.
    - Enter is not consumed outside browsing or on another tab.
    - A link inside the folder is not listed or read, and nothing outside the initiative's folder is read (assert on the guarded reads).
    - Truncation and the over-4 MiB case go through the shared limits (a small fake size is enough).
    - Existing panel tests still pass.
  - Docs, EN and ES, in "Initiatives in Pi":
    - replace "There is no Files tab in Pi yet." with a short description of the Files tab and its keys;
    - link to the Claude pane's Files tab description for the shared limits instead of copying them;
    - update the **Tab** bullet to name three tabs.
- Explicit exclusions:
  - No AutoWakeUp change (J005).
  - No change to the Claude pane's behavior; the move keeps its output identical.
  - No Markdown rendering in Pi, no file editing, no files outside initiative folders.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .`, `node tests/initiative-snapshot.mjs .` and `node tests/initiative-retrospective.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. **Tab** cycles three tabs in browsing mode only; **Enter** acts only in browsing mode on the Files tab.
  3. Only files inside the selected initiative's folder are listed and read, and links are not followed. The selected file shows below the tree within the panel's width and height, as data.
  4. The tree logic and limits are shared by both hosts and tested. The Claude pane's Files tab output is unchanged.
  5. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  6. The operator checks the panel in Pi once I0120's jobs are all integrated; the worker does not run Pi.
- Impact map: at base 09a55dcfe9f64ec7d114feef69af8709d0c6de8b.
  - Consumers of the change:
    - `mountPanel`, `draw` and `TAB_NAMES` in `tools/isswf-initiatives-pi-extension.mjs`;
    - `filesView`, `treeRows` and `openTree` in `hooks/register.tsx`;
    - the new exports of `tools/isswf-snapshot-core.mjs`.
  - Existing guards and checks:
    - `tests/isswf-initiatives-pi.mjs`, `tests/initiative-snapshot.mjs` and `tests/initiative-retrospective.mjs`;
    - `.factory/verification.json` checks `isswf-initiatives-pi`, `initiative-snapshot` and `claude-plugin-test`;
    - `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts:
    - `initiativesDir` and `joiner` in `tools/isswf-snapshot-core.mjs`;
    - `stateDirectory` in `tools/project-state.mjs`;
    - `guardedFs`, `tint`, `singleLine` and the J003 tab handling in the extension.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the Claude pane's Files tab has no unit test of its tree logic, so this job adds core tests. The Pi tab is new.
  - Build: `hooks/register.tsx` has no separate build here; keep its imports valid.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: the job of this brief is to avoid it; report anything left duplicated and why.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/initiative-snapshot.mjs .`.
  - `node tests/initiative-retrospective.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` and `.tsx` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd.
  - A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry.
  - If the core tests are in the same RED commit, also record their pair as `RED <sha> GREEN <sha> \`node tests/initiative-snapshot.mjs .\``.
  - List only pairs whose RED fails on an assertion.
- Methodology considered:
  - isswf-writing: not selected: a short paragraph per language that links to the existing description.
  - isswf-interview: not selected: the operator asked for parity with the Claude pane, and its documented Files tab defines it.
  - researcher: not selected: the Claude pane's code and the Pi tab handling were located.
  - planner: not selected: one tab plus a small core move.
  - design principles: selected: the tree logic goes to a core used by both hosts, not copied.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the tab must be checked against a fixture folder, and the core move must keep the Claude pane's output.
  - isswf-debug: not selected: there is no defect cause to find.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-e2e: not selected: the operator's final interactive check covers the live host (criterion 6).
  - isswf-security: selected: the tab reads files from disk. Reads stay inside initiative folders, never follow links, and show file text as data.
  - isswf-performance: selected: reads happen in `draw` only while the tab is current, never in `render`, and within the size limits.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence:
  - `.agents/roles/references/design-principles.md` → the core-versus-extension decisions;
  - `.agents/roles/references/verification-principles.md` → the RED/GREEN pairs and fixture checks.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The tab reads files from the operator's disk and adds keys to the panel's input handling.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 09a55dcfe9f64ec7d114feef69af8709d0c6de8b
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`, `tools/isswf-snapshot-core.mjs`, `tests/initiative-snapshot.mjs`, `hooks/register.tsx` (its Files tab moves to the shared core).
  - Docs: `docs/en/installation.md` and `docs/es/installation.md` ("Initiatives pane" and "Initiatives in Pi").
  - The installed Pi release files under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/`, read only.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - The I0120 plan Decisions: the operator asked for the Claude pane's Initiatives, Agents and Files tabs in Pi ("no tiene iniciaticas, Agentes y Archivos, como el de claude"), and checks the panel once at the end of I0120.
  - The Claude pane's "Files tab" description in `docs/en/installation.md` ("Initiatives pane").
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows was not observed. Paths are joined with `joiner` and compared with `/`, as the Claude pane does, so both separators are handled.

## Dependencies and ownership

- Dependencies: J003, integrated into `initiative/I0120` at 09a55dcf.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0120/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the dispatch default effort.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j004-a001`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review. The operator checks the panel once at the end of I0120 (Decisions 2026-12-21). If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
