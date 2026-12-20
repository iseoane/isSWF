# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J001, r1
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J001. The operator reported that the Pi side panel did not show under the normal `pi` command.
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20, recorded in the I0120 plan Decisions as the creation and start of I0120.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0120-j001-a001` in its worktree only. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: the Pi side panel mounts when Pi 1.10.0 runs through its managed launcher (`~/.pi/agent/bin/pi`, which runs `.../pi-coding-agent/dist/bundle/cli.js`), as it does through `.../dist/cli.js`. Any unrecognized CLI path or layout still keeps the compact widget.
- Why this work is needed:
  - `hostKit` (`tools/isswf-initiatives-pi-extension.mjs` around 304-310) accepts only a `process.argv[1]` realpath ending in `@earendil-works/pi-coding-agent/dist/cli.js`.
  - The managed launcher execs `dist/bundle/cli.js`, which bundles its own pi-tui into `dist/bundle/chunks/`. So `hostKit` returns nothing and only the compact widget shows.
  - Even with a kit resolved, `mountPanel` checks `original instanceof VStack` (around 388), which fails when the layout root comes from the bundle's own copy of the class.
  - Both copies mark layout nodes with the global `Symbol.for("@earendil-works/pi-tui/layout-node")`. The bundle chunk `dist/bundle/chunks/chunk-WBFRACXY.js` holds it, and so does `node_modules/@earendil-works/pi-tui/dist/layout-node.js`. The extension's `chatLayout` already inspects that protocol.
  - The release installs `@earendil-works/pi-tui` 1.10.0 beside `pi-coding-agent` in `~/.pi/agent/install/releases/1.10.0/node_modules/`.
- Size: S, launcher recognition and one structural check.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `hostKit`: also accept a realpath ending in `@earendil-works/pi-coding-agent/dist/bundle/cli.js`, with either path separator, and resolve `@earendil-works/pi-tui` from the CLI file as today. Before relying on it, confirm from the installed release's files that `createRequire(<bundle cli>)('@earendil-works/pi-tui')` resolves to the installed `pi-tui` 1.10.0. Report the resolved path in the attempt. Keep the rule that the kit never comes from the project's dependencies or the extension's own environment.
  - `mountPanel`: replace `original instanceof VStack` with a structural check on the layout-node protocol (`node(original)?.type === 'vstack'`). This is the same protocol `chatLayout` already validates. Keep every other refusal (terminal rows, `chatLayout`, render function).
  - The split it builds uses `VStack`/`HStack` from the resolved kit, inserted into the bundle's TUI.
    - From the installed release's files, check that the bundle's layout renderer reads children through the layout-node symbol, not through `instanceof` or private fields of its own classes.
    - Report what you read, with paths.
    - If the bundle cannot render nodes from another copy, stop and report that as a blocker instead of working around it.
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs`, which already injects a fake `piTui` and a fake fullscreen layout (around 230-300):
    - A layout root built by a different class than the kit's `VStack`, with the same layout-node symbol, still mounts the panel. This fails today on `instanceof`.
    - `hostKit` path recognition: export a small pure predicate for the CLI path if needed. Cover `dist/cli.js` and `dist/bundle/cli.js` on POSIX and Windows separators, and refuse another file such as `dist/bundle/rpc-entry.js` or a project's `node_modules` path.
    - A foreign layout still keeps the compact widget, as the existing tests show.
  - Docs, EN and ES:
    - `docs/en/installation.md` line 61 ("Compatibility") and its Spanish mirror: state that the panel works under the managed launcher (`dist/bundle/cli.js`) and the Node CLI (`dist/cli.js`) of Pi 1.10.0.
    - Remove any wording that implies only the Node CLI works.
- Explicit exclusions:
  - No colors, width, tabs or other panel content: those are J002-J004.
  - No change to AutoWakeUp, the compact widget or the director widget.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .` and `node tests/initiative-retrospective.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. Both CLI paths are recognized on both separators. Other paths are refused.
  3. A layout root from another class copy with the same protocol mounts the panel. A foreign layout does not.
  4. The attempt reports, from the installed release's files, how the bundle's pi-tui renders layout nodes and where `@earendil-works/pi-tui` resolves from the bundle CLI.
  5. The operator confirms the panel in an interactive `pi` session. The coordinator records that after review; the worker does not run Pi.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
- Impact map: at base 73e4f3dd8af828c9430ef8c60508d8ddac85e753.
  - Consumers of the change: `hostKit` and `mountPanel` in `tools/isswf-initiatives-pi-extension.mjs`, called from `draw` (around 953, `mountPanel(ctx.ui, current, io.piTui)`).
  - Existing guards and checks: `tests/isswf-initiatives-pi.mjs`, `.factory/verification.json` check `isswf-initiatives-pi`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `node()` and `nodeKey` (around 315), `chatLayout` (around 320-346).
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched file.
  - Tests: the fake fullscreen layout is tested; the bundle path is not. This job adds it.
  - Build: no build step.
  - Dead code: Knip runs in CI. Export only what a test imports.
  - Duplicated logic: reuse `node()`.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tests/initiative-retrospective.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-initiatives-pi-extension.mjs tests/isswf-initiatives-pi.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per language.
  - isswf-interview: not selected: the operator reported the defect and started I0120 (Decisions 2026-12-20).
  - researcher: not selected: the cause was observed. The bundle path and the missing panel came from the operator's session; the unbundled CLI showed the panel.
  - planner: not selected: two small changes.
  - design principles: not selected: no new structure.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the bundle's rendering of foreign nodes must be shown from its files, not assumed.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: a cheap local regression.
  - isswf-e2e: not selected: an interactive Pi run is the operator's check (criterion 5).
  - isswf-security: selected: the module is resolved only from the actual Pi CLI. Keep the project's dependencies out.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the bundle rendering evidence and the RED/GREEN pair.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security and verification principles.

## Independent review

- Required: yes. The change touches the host trust rule for where the TUI module comes from.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 73e4f3dd8af828c9430ef8c60508d8ddac85e753
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`.
  - Docs: `docs/en/installation.md`, `docs/es/installation.md`.
  - The installed Pi release files under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/`, read only.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - The I0120 plan Decisions grounding.
  - The operator's session: the panel was missing under `~/.pi/agent/bin/pi` and showed under `node .../dist/cli.js -e tools/isswf-initiatives-pi-extension.mjs`.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows was not observed. The managed launcher there runs the same bundle file, which is why the path predicate takes both separators.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0120/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j001-a001`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review and the operator's interactive check. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
