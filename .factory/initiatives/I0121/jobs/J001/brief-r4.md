# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J001, r4
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J001. The operator asked: "por cierto podemos añadir codex y opencode a la delegacion etc.. por acpx? iniciativa nueva."
- Trusted authorization reference: the operator's request above (I0121 creation), "despues de 120 ponte con el 121, luego el 111 ¿ok?", "pues adelante y ya sabe si puedes paralelizar adelante!" (start, 2026-12-21), and the answers recorded in the I0121 plan Decisions of 2026-12-21: one-off lockfile permission for the coordinator, and `gpt-6.2-sol` at `high` for the Codex worker.
- Request mode: started; correction cycle 3 of 3. The coordinator skill grants three correction cycles to a job that changes dispatch or guards together with a host boundary (`.agents/skills/isswf-coordinator/SKILL.md`, size and budget); r1 to r3 stated two, which under-counted this job. A002 (worker) added the Codex worker launch with the guard hook; A003 (coordinator) set the worker's sandbox mode to `danger-full-access` after the live run showed `workspace-write` keeps `.git` read-only (operator decision "Sin sandbox + hooks", 2026-12-21); the second live run met criterion 8. Review V001 (round 1, candidate f78e284dadf935dce7bbc21d4bdcaf4e22d508cd) failed Standards and Spec: F1, the Codex hook runs only `shellCommandDeny` (the command guard and the pinned install inputs), while the Pi worker's command guard also runs, on every shell call, `checkBranch` (bound to the task's `checkout:`/`branch:` assignment), `checkPlanCommit`, `checkVerificationCommit`, `checkRecordsPush` and `checkIntegrationGate` (`tools/isswf-command-guard-pi-extension.mjs`, the `tool_call` handler); with no OS sandbox, a Codex worker can switch branch off its assignment, commit a plan or `.factory/verification.json` change, push records or integrate. F2, the docs claim parity the code lacks. F3 (no post-write record check after `apply_patch`) is a known limit, F4 and F5 are not material (V001 Finding resolutions).
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Correction A004: a worker on branch `i0121-j001-a004`, built on A003's candidate f78e284dadf935dce7bbc21d4bdcaf4e22d508cd. Same limits as A002 below. The coordinator then runs the live Codex check again.
  - Worker (A002, done): edits and commits on branch `i0121-j001-a002` in its worktree only. No package installs, no network, no live model dispatches, no push, no change to `delegation/` or `tooling/host-tests/` manifests or lockfiles (the coordinator's pin commit owns them). Reading the installed packages under the worktree's `tooling/host-tests/node_modules/` and under `~/.local/share/isswf/acpx/node_modules/` is permitted. Do not run Codex, `codex-acp`, Pi or Claude Code.
  - Coordinator: the pin commit (below), the pinned-prefix install, the real Codex worker run on Linux after GREEN, push of the job branch and integration into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the live run.
- Coordinator-assigned ID; do not reuse it: I0121-J001-r4
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main`.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`; `isswf-security` (the dispatch guard is a trust boundary).

## Objective

- Observable outcome: `node tools/isswf-dispatch.mjs --agent codex --role isswf-worker …` launches Codex through the pinned acpx 0.26.0 and the pinned `@agentclientprotocol/codex-acp` 2.16.1, with the model and effort from `agents.codex["isswf-worker"]` in the dispatch selection, passes the same dispatch guard as a Claude or Pi worker, and writes the same run record and result.
- Why this work is needed: the operator has a Codex subscription and wants isSWF to delegate to it through acpx, like Claude and Pi.
- Grounding at the checkpoint (confirm before editing):
  - `tools/isswf-dispatch-core.mjs`: `AGENTS` (line 37) has rows for `claude` and `pi` only; `GUARD_INPUTS` (line 57), `LAUNCH_TOOLS` (line 618), `READ_ONLY_MECHANISMS` (line 758), `EVIDENCE_ROUTES` (line 190), `resolvePinnedInstall` (line 965) and `runDispatch` (line 1169; selection at 1279-1309).
  - `tools/isswf-dispatch-guard-core.mjs`: `selectionEntry` (line 116) and `validateDispatch` (line 466). `validateDispatch` checks only the calls `callsOf(host, input)` recognizes for a role agent; an unknown guard host or input shape yields no call and `allow: true`.
  - `tools/isswf-acpx-pins.mjs` pins acpx 0.26.0, `claude-agent-acp` 0.117.1 and `pi-acp` 0.0.36. The `tools/isswf-dispatch.mjs` usage line accepts `--agent <claude|pi>`.
  - Role profiles exist under `.agents/hosts/claude/agents` and `.agents/hosts/pi/agents`.
  - The acpx 0.26.0 registry declares `codex` through `@agentclientprotocol/codex-acp` (bin `codex-acp`). `codex-acp` 2.16.1 starts `CODEX_PATH` or its bundled `@openai/codex` (`@openai/codex/bin/codex.js`, native binary from optional dependencies).
- The coordinator's pin commit, on the branch on top of the checkpoint before this attempt: `codex` in `ACPX_PINS.adapters` (`@agentclientprotocol/codex-acp`, 2.16.1, bin `codex-acp`), the same dependency in `delegation/package.json` and `tooling/host-tests/package.json`, and both lockfiles. Keep it; if a test that checks pins against the manifests fails on it, report it rather than edit the lockfiles.
- Coordinator probe, 2026-12-21, Codex 0.178.0 from `tooling/host-tests/node_modules/@openai/codex/bin/codex.js` (`codex exec`, model `gpt-6.2-sol`, stdin closed), with a PreToolUse command hook that denies every call:
  - Passed as `-c 'hooks.PreToolUse=[{matcher="",hooks=[{type="command",command="<script>"}]}]'` alone, the hook is listed but `untrusted` and is skipped silently: the shell command ran and the hook never fired, with no warning on stderr.
  - `codex app-server` JSON-RPC (`initialize`, then the `initialized` notification, then `hooks/list` with `{cwds: [<cwd>]}`) lists that hook as `key: "/<session-flags>/config.toml:pre_tool_use:0:0"`, `source: "sessionFlags"`, `trustStatus: "untrusted"`, and a `currentHash` (`sha256:<hex>`) that depends on the hook definition.
  - Adding the trust as a session flag too, as an inline table, `-c 'hooks.state={"/<session-flags>/config.toml:pre_tool_use:0:0"={trusted_hash="<currentHash>"}}'`, makes the hook run. The dotted form `hooks.state."<key>".trusted_hash=…` is refused by the `-c` parser because the key contains dots. `~/.codex/config.toml` was not changed.
  - The hook's deny output `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<reason>"}}` blocked the call (`hook: PreToolUse Blocked`) and the model reported the reason.
  - Hook stdin is one JSON object: `session_id`, `turn_id`, `transcript_path`, `cwd`, `hook_event_name`, `model`, `permission_mode`, `tool_name`, `tool_input`, `tool_use_id`. A shell call has `tool_name: "Bash"` and `tool_input.command` (the command string). A file edit has `tool_name: "apply_patch"` and `tool_input.command` holding the patch text (`*** Begin Patch` / `*** Add File: <path>` / `*** Update File: <path>` / `*** Delete File: <path>` …), which the hook also blocked.
  - `codex-acp` 2.16.1 passes the `hooks` key of the `CODEX_CONFIG` JSON to `codex app-server` as `-c hooks=<toml>` (`prepareCodexStartupConfig`); A001 cited it. Not probed: that this route yields the same session-flag key, and Codex's default sandbox for a linked worktree, whose Git directory is outside the worktree.
- The branch `i0121-j001-a002` starts from `a5d87aa251bf46172d64392b422dbf1d8a8fc7a9` (the pin commit 28428674b8c7a99560a33932bbfd2c47cd7694a7, the checkpoint merge and the A001 record) with this checkpoint merged in. Keep A001.
- Size: M.

## Scope and acceptance

- Included:
  1. An `AGENTS` row for `codex` and everything a row needs: the acpx agent name, the effort option and value form `codex-acp` 2.16.1 accepts (read its source in `tooling/host-tests/node_modules/@agentclientprotocol/codex-acp/dist/index.js`; cite the function in the attempt record), the role-profile directory and delivery, `LAUNCH_TOOLS`, and the guard host and input shape.
  2. The dispatch guard applies to a Codex call exactly as to a Claude or Pi call: selection model and effort, the Override line, brief, plan, checkpoint and base. Use the existing guard host shape if it fits; add a host to the guard core only if needed. Tests, RED first: a codex dispatch with the wrong model, the wrong effort, a missing brief and a mismatched checkpoint is refused with the same condition as for Claude; a codex row whose guard would see no call must fail a test, not pass silently.
  3. Codex role profiles under `.agents/hosts/codex/agents/` for the four roles, in the style of the existing ones, with the tools the Codex launch gives. `profileToolsOutsideLaunch` covers them.
  4. A read-only role (`isswf-reviewer`, `isswf-researcher`, `isswf-planner`) on `codex` is refused before launch with a clear reason that names I0121 J002, through the existing read-only mechanism check, until J002 adds one.
  5. Command and record guards for the Codex worker, at parity with the Pi worker's `subagentOnlyExtensions` (`tools/isswf-command-guard-pi-extension.mjs` and `tools/isswf-record-guard-pi-extension.mjs`):
     - A Codex PreToolUse hook script under `tools/` that reads the hook stdin above and applies the same cores the Pi and Claude adapters use (`tools/isswf-command-core.mjs` `guardCommand` and `checkPinnedInstallInputs`, `tools/isswf-record-guard-core.mjs`): `Bash` through the command guard; `apply_patch` through the record guard for each path in the patch. It prints the deny output with the same reason text the Pi adapter gives, and prints nothing for an allowed call. An unknown `tool_name`, or input it cannot parse, is denied with a reason, never allowed silently. Reuse the Pi adapter's decision code; do not copy the rules.
     - The launch passes the hook and its trust through `CODEX_CONFIG` (`hooks.PreToolUse` and `hooks.state`), keeping any `CODEX_CONFIG` the operator set. Before starting acpx it obtains the hook's key and `currentHash` from the bundled Codex's `codex app-server` `hooks/list` with that same config, and after adding the trust confirms the hook is `trusted`. If either step fails, or the hook is not listed as trusted, the launch is refused with a reason, before any model call. Do not compute the hash yourself and do not write the user's Codex configuration.
     - The launch lets the worker commit in its linked worktree (the worktree's Git directory is outside it) without widening write access beyond the worktree and that Git directory; cite the `codex-acp` or Codex setting used.
     - Tests, RED first, with stand-ins (no Codex run): the hook script denies a guarded command (for example a package install outside the pinned prefix) and a protected record write through `apply_patch`, and allows a plain command and a plain edit; an unknown tool is denied. The launch refuses when the stand-in `hooks/list` reports the hook `untrusted` or fails, and passes the expected `CODEX_CONFIG` when it reports `trusted`.
  6. The run record and result have the same fields as a Claude or Pi run (`agent`, `acpxAgent`, `adapter`, `model`, `effort`, `effortOption`, …).
  7. The usage line accepts `--agent <claude|pi|codex>`.
  8. Windows: launch-argument tests for the codex adapter path, as for the existing adapters (the native run is I0115 J003).
  9. Docs, EN and ES: installation (the codex adapter in the pinned prefix, Codex login with `~/.codex` or `CODEX_HOME`, `CODEX_PATH`), operations (`--agent codex`, the selection entry `agents.codex["isswf-worker"]`, read-only roles pending J002).
- Tests: stand-in adapter tests in `tests/isswf-dispatch.mjs` and `tests/isswf-dispatch-guard.mjs` (or the file the existing tests for the same behavior use), RED before GREEN. Existing dispatch tests keep passing.
- Explicit exclusions:
  - No OpenCode (J003, J004). No read-only Codex mechanism (J002). No coordinator host for Codex.
  - No change to `.factory/dispatch-selection.json`; the coordinator adds the codex entry for the real run.
  - isswf-performance and isswf-observability: not selected; the triggers do not apply.
  - isswf-handoff: not selected; the coordinator prepares the review with isswf-review-prepare.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .` and `node tests/isswf-dispatch-guard.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. A codex worker dispatch with a stand-in adapter launches through the pinned acpx with the codex adapter, model and effort from the selection, and writes the run record and result with the same fields as Claude and Pi.
  3. Guard refusals for codex match Claude's for the same faults, and no codex call can pass the guard unchecked.
  4. A read-only role on codex is refused before launch, naming J002.
  5. The Codex worker launch carries the PreToolUse guard hook with its trust confirmed through `hooks/list`, refuses to start otherwise, and the hook denies what the Pi worker's command and record guards deny (scope item 5).
  6. Docs in both languages match the behavior.
  7. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  8. The coordinator's real Codex worker run on Linux, after GREEN, writes a finished run record; in it the guard hook denies a refused command, and the worker creates a file with `apply_patch` and commits it in its linked worktree. The session's turn context shows sandbox `danger-full-access`.
- Impact map: at the checkpoint.
  - r4 change (correction of V001 F1 and F2):
    - Extract the shell-call decision of the Pi worker command guard, everything the `tool_call` handler of `tools/isswf-command-guard-pi-extension.mjs` runs for a shell tool after the Codegraph check (the command guard and pinned install inputs where the checkout uses isSWF, `checkBranch`, `checkPlanCommit`, `checkVerificationCommit`, `checkRecordsPush`, `checkIntegrationGate`), into one exported function in `tools/isswf-shell-guard.mjs` that returns the deny reason, the integration gate's note and the directories to observe again. The Pi extension and the Codex hook both call it; the Pi extension's behavior and its tests do not change. Do not copy the rules.
    - The Codex hook calls it for `Bash` with the event's `cwd`. Each hook call is a new process, so its branch store is empty per call; the assignment gives the expected branch, so a commit off the assigned checkout or branch is still refused (`checkBranch` compares the observed branch with the assignment). The launch passes `--branch <name>` beside `--checkout`, from the task's assignment that `runDispatch` already reads for a worker; the hook refuses to decide without both.
    - The integration gate's observe-mode note cannot be appended to a Codex result from a PreToolUse hook; drop it for Codex and say so in the docs.
    - Tests, RED first, with stand-ins (no Codex run), in the file the existing Codex hook tests use: through the hook script, a `git checkout main` then a `git commit` in a checkout on another branch than the assignment, a commit that stages a `.factory/verification.json` whose `derivedFrom` hash no longer matches its source (as the existing verification guard tests stage it), and a commit that stages a plan `isswf-status` cannot read back are each denied with the same reason as the Pi extension gives; a plain commit on the assigned branch is allowed. A launch test asserts the hook command carries `--branch`.
    - Docs, EN and ES, Codex bullet of `operations.md`: what the hook applies (the full shell-call chain and the pre-write record location check), and its limits (no post-write record check after `apply_patch`, no integration gate note).
  - r3 change: `prepareCodexHookLaunch` in `tools/isswf-codex-launch-core.mjs` sets `sandbox_mode = "danger-full-access"` in the child's `CODEX_CONFIG` instead of adding the Git common directory to `sandbox_workspace_write.writable_roots`; an operator `CODEX_CONFIG` that sets `sandbox_mode` is refused with `codex-config-conflict`, as one that sets `hooks` is. Tests in `tests/isswf-dispatch.mjs` (RED first) and the Codex paragraph of `docs/en/operations.md` and `docs/es/operations.md`.
  - Consumers of the change: the new Codex hook script and its callers; `runDispatch` and `dispatch` in `tools/isswf-dispatch-core.mjs`; `validateDispatch`, `checkSelection` and `selectionEntry` in `tools/isswf-dispatch-guard-core.mjs`; `profileToolsOutsideLaunch`; `tools/isswf-dispatch.mjs`; `tools/isswf-handoff.mjs` and `tools/isswf-review-prepare.mjs` through `selectionEntry`; `tools/isswf-command-guard*` through `ACPX_PINS` and the pinned prefix install rule.
  - Existing guards and checks: `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-command-guard.mjs`, `.factory/verification.json` checks `isswf-dispatch` and `isswf-dispatch-guard`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: the `AGENTS` row table, `GUARD_INPUTS`, `LAUNCH_TOOLS`, `READ_ONLY_MECHANISMS`, `resolvePinnedInstall`, `resolveHost`, and the stand-in adapter the dispatch tests use.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: Claude and Pi dispatch, guard and refusals are tested; codex is not. This job adds it. The command and record guard cores have their own tests (`tests/isswf-command-guard.mjs`, `tests/isswf-record-guard*.mjs`); the Codex hook adds adapter tests, not rule tests.
  - Build: none.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: per-agent differences live in the `AGENTS` row and its tables, not in branches on the agent name.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-command-guard.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`<command>\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion. isswf-security: the attempt's Method application report entry with the guard and launch-permission analysis of scope item 5.
- Methodology considered:
  - isswf-writing: not selected: a few paragraphs per language in existing sections.
  - isswf-interview: not selected: the operator's answers settle the scope.
  - researcher: not selected: the coordinator grounded the adapter version, protocol and Codex home.
  - planner: not selected: one agent row and its tables.
  - design principles: selected: one row per agent, no per-agent branches.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: refusal tests for each guard fault, not only the happy path.
  - isswf-debug: not selected: no defect to locate.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-security: selected: the dispatch guard and the worker's shell and record guards are trust boundaries.
  - isswf-e2e: not selected: the coordinator's real run covers the live launch (criterion 8).
  - isswf-performance: not selected: one more table row, no measured slowness.
  - isswf-observability: not selected: the run record already carries the launch fields.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one table row per agent, no per-agent branches outside it; `.agents/roles/references/verification-principles.md` → the RED/GREEN pairs and refusal tests; `.agents/skills/isswf-security/SKILL.md` → the guard and launch-permission analysis in criterion 5.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The change extends the dispatch guard and launch, a trust boundary.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 2, a delta round from V001's candidate. Prior: V001 (round 1, base 27633c7dd914389df3a502de3e86eb49a5cf8895, candidate f78e284dadf935dce7bbc21d4bdcaf4e22d508cd, fail: F1, F2).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 27633c7dd914389df3a502de3e86eb49a5cf8895
- Referenced input paths:
  - Records: `.factory/initiatives/I0121/plan.md`, `.factory/initiatives/I0121/jobs/J001/V001.md`, `.factory/initiatives/I0121/jobs/J001/A003.md`.
  - Code and tests: `tools/isswf-shell-guard.mjs`, `tools/isswf-codex-guard-hook.mjs`, `tools/isswf-codex-launch-core.mjs`, `tools/isswf-branch-guard-core.mjs`, `tools/isswf-plan-commit-guard-core.mjs`, `tools/isswf-verification-guard-core.mjs`, `tools/isswf-records-push-guard-core.mjs`, `tools/isswf-integration-gate-core.mjs`, `tools/isswf-command-core.mjs`, `tools/isswf-record-guard-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-record-guard-pi-extension.mjs`, `tools/isswf-dispatch-core.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-dispatch.mjs`, `tools/isswf-acpx-pins.mjs`, `tools/isswf-host-command.mjs`, `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`.
  - Profiles: `.agents/hosts/claude/agents/`, `.agents/hosts/pi/agents/`.
  - Docs: `docs/en/installation.md`, `docs/es/installation.md`, `docs/en/operations.md`, `docs/es/operations.md`.
  - Read only: `tooling/host-tests/node_modules/@agentclientprotocol/codex-acp/`, `tooling/host-tests/node_modules/@openai/codex/`, `~/.local/share/isswf/acpx/node_modules/acpx/dist/`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0121/plan.md` at the checkpoint.
- Grounding or prior evidence: the I0121 plan Decisions of 2026-12-21; A001 (`.factory/initiatives/I0121/jobs/J001/A001.md` on the branch); the coordinator probe under Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows not observed (I0115 J003); the hook script must run on Windows too (launch it with `node`, not a shell script). The live Codex launch is run by the coordinator after GREEN, not by the worker.

## Dependencies and ownership

- Dependencies: none.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j001-a004` (A004); A003 used `/home/iseoane/Work/isSWF-worktrees/i0121-j001-a003`; A002 used `/home/iseoane/Work/isSWF-worktrees/i0121-j001-a002`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief revision and the pin commit. The A001 worker owned `.factory/initiatives/I0121/jobs/J001/A001.md`; the A002 worker owned `.factory/initiatives/I0121/jobs/J001/A002.md`; the coordinator owns `A003.md`; the A004 worker owns `A004.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the effort the dispatch selection gives `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record; stop and report if the shared decision cannot keep the Pi extension's tests passing unchanged.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0121-j001-a004`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: A001 and A002 worker calls and A003 (coordinator) are used; this correction cycle has one worker call (A004); three review rounds and three correction cycles in total, of which one round (V001) and three cycles are now used, so two review rounds remain and no further correction cycle; subscription only; one more real Codex worker run by the coordinator. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0121` with `isswf-integrate` after a passing review and the real run. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
