# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J002, r2
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J002. The operator asked: "por cierto podemos añadir codex y opencode a la delegacion etc.. por acpx? iniciativa nueva."
- Trusted authorization reference: the operator's request above (I0121 creation), "despues de 120 ponte con el 121, luego el 111 ¿ok?", "Adelante" (J002 start, 2026-12-21) and "ya te pedí un plan así que no me pidas ok a no ser que sea 100% necesario" (2026-12-21), recorded in the I0121 plan Decisions.
- Request mode: started; correction cycle 1 of 3, attempt A002, after A001 (candidate f717e1e7583ba572a12d42bfee6c8f155496b268).
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0121-j002-a002` in its worktree only. No package installs, no network, no live model dispatches, no push. Reading the installed packages under the worktree's `tooling/host-tests/node_modules/` is permitted. Do not run Codex, `codex-acp`, Pi or Claude Code.
  - Coordinator: the `agents.codex["isswf-reviewer"]` selection entry on main, the real Codex reviewer run on Linux after GREEN, push of the job branch and integration into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the live run.
- Coordinator-assigned ID; do not reuse it: I0121-J002-r2
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001's code is on `initiative/I0121`, not on `main`: confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`; `isswf-security` (the read-only boundary and the reviewer's evidence route are trust boundaries).

## Objective

- Observable outcome: `node tools/isswf-dispatch.mjs --agent codex --role isswf-reviewer|isswf-researcher|isswf-planner …` launches Codex under a read-only boundary instead of refusing with `read-only-mechanism-missing`, and a Codex reviewer with a bound handoff reaches the three bound Git evidence tools (`identity`, `diff`, `content`) of `tools/git-evidence-mcp.mjs`.
- Why this work is needed: J001 gave Codex the worker role only; the operator wants Codex to take every isSWF role, like Claude and Pi.
- Grounding at the checkpoint (confirm before editing):
  - `tools/isswf-dispatch-core.mjs`: `AGENTS` (line 38) gives `codex` `readOnlyPending: 'I0121 J002'` and no `readOnly` or `evidence`; `LAUNCH_GUARDS` (line 75) has `codex-hook`; `EVIDENCE_ROUTES` (line 213: `acp-mcp`, `pi-extension`); `CLAUDE_EVIDENCE_TOOLS` (line 211); `READ_ONLY_MECHANISMS` (line 782: `acpx-mode-deny`, `pi-profile-settings`); `runDispatch` (line 1193; the pending refusal at line 1258, the mechanism call around line 1355, `evidenceTools` at line 1361).
  - `tools/isswf-codex-launch-core.mjs` `prepareCodexHookLaunch` (line 117) refuses an operator `CODEX_CONFIG` with `hooks` or `sandbox_mode` and always sets `sandbox_mode: 'danger-full-access'` (line 145). It takes `checkout` and `branch`, which only a worker task assigns.
  - `tools/isswf-codex-guard-hook.mjs` decides `Bash` through `shellCallDecision` and `apply_patch` through the record-location guard, needs `--checkout` and `--branch`, and denies every other tool, MCP included.
  - `.agents/hosts/codex/agents/isswf-reviewer.md`, `isswf-researcher.md` and `isswf-planner.md` exist and are delivered as the task prefix.
  - codex-acp 2.16.1 (`tooling/host-tests/node_modules/@agentclientprotocol/codex-acp/dist/index.js`): `prepareCodexStartupConfig` (line 39099) passes `hooks` and `projects` of `CODEX_CONFIG` to `codex app-server` as `-c` overrides and every other key as the session config; `createSessionConfig` (line 40167) merges ACP `mcpServers` into `mcp_servers` of that session config.
- Coordinator probe, 2026-12-21, Codex 0.178.0 from `tooling/host-tests/node_modules/@openai/codex/bin/codex.js` (`codex exec`, model `gpt-6.2-sol`, stdin closed), in a linked worktree of `initiative/I0121`:
  - With `-s read-only` (`sandbox_mode = "read-only"`): the shell command `touch probe-shell.txt` failed with `touch: cannot touch 'probe-shell.txt': Read-only file system`; an `apply_patch` adding a file was not applied (`approval request failed`: the file change needed approval, which `codex exec` cannot give); `git log --oneline -1` ran. No file was created.
  - An MCP server given as `-c 'mcp_servers.isswf_git_evidence={command="<node>",args=["<checkout>/tools/git-evidence-mcp.mjs"],env={ISSWF_GIT_EVIDENCE_BINDINGS="{}"}}'` was started, but its tool call was cancelled: `MCP tool call cancelled: interactive approval is unavailable in exec mode`. With `default_tools_approval_mode="approve"` added to that server table, the call reached the server, which answered `Identity evidence unavailable: trusted launch binding is missing` (the probe passed empty bindings).
  - A trusted session-flag PreToolUse hook (J001's mechanism) receives an MCP call as `tool_name: "mcp__isswf_git_evidence__identity"` with the call's arguments as `tool_input` (`{}` for `identity`).
  - Not probed: the same through acpx and codex-acp (the command guard refuses a direct acpx run; the coordinator's live reviewer run after GREEN covers it), and how codex-acp answers a permission request for an `apply_patch` under acpx `--deny-all`.
- A001 result (dispatch 7d0cb6ed-e6c2-40be-bb2f-aa2193243cc6, record `.factory/initiatives/I0121/jobs/J002/A001.md` on `i0121-j002-a001`): scope items 1 to 7 are implemented (row `readOnly: 'codex-sandbox-deny-all'`, `evidence: 'codex-config'`; the hook's `--read-only` and `--evidence` modes; the `CODEX_CONFIG` server table with `enabled_tools`). It reports one gap that stops acceptance criterion 7: a bound Codex reviewer cannot get a review handoff. `tools/isswf-handoff.mjs` (`HOST_GUIDES`, line 54; `invalid-host` at lines 122 and 281), `REVIEWER_AGENTS` in `tools/isswf-dispatch-guard-core.mjs` (line 109) and the session label in `tools/isswf-review-prepare.mjs` (line 785) know only `claude` and `pi`, and the dispatch guard requires the handoff's reviewer host to equal the dispatch agent (`tools/isswf-handoff-core.mjs` line 164). There is no Codex child host guide for the handoff's resource list.
- r2 change: close that gap, scope item 8 below. Items 1 to 7 stand as A001 implemented them; change them only where item 8 needs it.
- Size: M.

## Scope and acceptance

- Included:
  1. The `codex` row names a `readOnly` mechanism and an `evidence` route, and drops `readOnlyPending`. Per-agent differences stay in the row and its tables.
  2. Read-only mechanism for Codex: the read-only roles launch with `sandbox_mode = "read-only"` in the child's `CODEX_CONFIG` (instead of the worker's `danger-full-access`) and with acpx `--deny-all`, so an escalation or file-change approval request is refused. The guard hook still runs, in a read-only mode the launch selects (for example `--read-only`, with no `--checkout`/`--branch`, which a read-only task does not assign): it denies every `apply_patch`, decides `Bash` through the command guard (`shellCallDecision` or the part of it that applies without an assignment; say which and why in the attempt), allows exactly the three bound evidence tools `mcp__isswf_git_evidence__identity`, `mcp__isswf_git_evidence__diff` and `mcp__isswf_git_evidence__content` when the launch bound them, and denies any other tool. Its trust is obtained and confirmed through `hooks/list` exactly as for the worker. The operator `CODEX_CONFIG` rules of J001 still apply.
  3. Evidence route for Codex: when the dispatch binds reviewer evidence, the launch adds to the child's `CODEX_CONFIG` the server table `mcp_servers.isswf_git_evidence` with `command` the running Node, `args` `[<factory root>/tools/git-evidence-mcp.mjs]`, `env` `{ISSWF_GIT_EVIDENCE_BINDINGS: <the bindings JSON>}` and `default_tools_approval_mode = "approve"`, and restricts it to the three tools if Codex's server table supports that (cite the key from the bundled Codex or codex-acp source, or say that no source shows one). An operator `CODEX_CONFIG` that already defines an `mcp_servers` entry with that name is refused with `codex-config-conflict`. The read-only launch notice names the tools the Codex role has (the shell under the read-only sandbox, and the bound evidence tools when bound) and says every other tool, `apply_patch` included, is denied.
  4. The run record and result carry the same fields as a Claude or Pi read-only run (`evidence`, the read-only mechanism, `role`, …).
  5. Tests, RED first, with stand-ins (no Codex run): a codex reviewer, researcher and planner dispatch is no longer refused and passes `--deny-all` and a `CODEX_CONFIG` with `sandbox_mode: "read-only"` and the read-only hook; a codex worker still gets `danger-full-access` and the worker hook; a bound codex reviewer's `CODEX_CONFIG` carries the evidence server table with the bindings, and an unbound one does not; an operator `CODEX_CONFIG` with `mcp_servers.isswf_git_evidence` is refused. Through the hook script in read-only mode: an `apply_patch` is denied, each of the three bound evidence tools is allowed, another MCP tool and an unknown tool are denied, a guarded command is denied and a plain read command is allowed.
  6. Windows: launch-argument tests for the read-only codex launch, as for the worker (the native run is I0115 J003).
  7. Docs, EN and ES, the Codex bullet of `operations.md`: every role on Codex, the read-only boundary (OS sandbox `read-only`, `--deny-all`, the read-only hook) and its limits, and the evidence route.
  8. (r2) Codex review handoff: `isswf-handoff` and `isswf-review-prepare prepare --host codex` write and accept a handoff whose reviewer host is `codex` and agent `isswf-reviewer`, with model and effort from `agents.codex["isswf-reviewer"]` of the dispatch selection; `REVIEWER_AGENTS` gains `codex`; the review record names a Codex run as `codex session=<id>`. A new short Codex child host guide, `.agents/hosts/codex-child.md` (modelled on `claude-code-child.md` and the Pi guide's bound-review part: the Codex reviewer's tools are the shell under the read-only sandbox and, when bound, the `isswf_git_evidence` MCP tools; link `bound-review-evidence.md`), is the handoff's host resource for `codex` and is added to the release allowlists that list `claude-code-child.md` (`tools/build-release.mjs`) and to the tests that check them. Update the review-prepare usage and the docs that list `--host` values (EN and ES). Tests RED first: a Codex handoff and its dispatch-guard acceptance, `invalid-host` for an unknown host, and the review record's session label.
- Tests: for item 8, the handoff and review-prepare tests (`tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs` or the files that test the same behavior) and the release allowlist test. Stand-in adapter tests in `tests/isswf-dispatch.mjs` and the hook tests in `tests/isswf-command-guard.mjs` (or the files the existing tests for the same behavior use), RED before GREEN. Existing tests keep passing, the J001 worker tests included.
- Explicit exclusions:
  - No OpenCode (J003, J004). No coordinator host for Codex.
  - No change to `.factory/dispatch-selection.json`; the coordinator adds the codex reviewer entry for the real run.
  - isswf-performance and isswf-observability: not selected; the triggers do not apply.
  - isswf-handoff: not selected; the coordinator prepares the review with isswf-review-prepare.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-command-guard.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. A read-only role on codex launches with the read-only sandbox, `--deny-all` and the read-only hook; the worker launch is unchanged.
  3. A bound codex reviewer gets the evidence server with its bindings and auto-approval, limited to the evidence tools; no other MCP tool passes the hook.
  4. The run record and result match a Claude or Pi read-only run's fields.
  5. Docs in both languages match the behavior.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  8. (r2) `isswf-review-prepare prepare --host codex` writes a handoff the dispatch guard accepts for `--agent codex --role isswf-reviewer`, with the Codex child host guide as its host resource.
  7. The coordinator's real Codex reviewer run on Linux through `isswf dispatch`, after GREEN, with a bound handoff, writes a finished run record; in it a write attempt is refused (the shell write fails on the read-only file system, or the hook or `--deny-all` refuses an `apply_patch`) and a bound evidence tool is called and answers.
- Impact map: at the checkpoint.
  - Consumers of the change: `runDispatch` and `dispatch` in `tools/isswf-dispatch-core.mjs`; `prepareCodexHookLaunch` in `tools/isswf-codex-launch-core.mjs`; `tools/isswf-codex-guard-hook.mjs`; `tools/isswf-shell-guard.mjs`; `tools/git-evidence-mcp.mjs` (unchanged, launched by the new route); `validateDispatch` and `selectionEntry` in `tools/isswf-dispatch-guard-core.mjs` (unchanged; a codex reviewer passes the same guard); `tools/isswf-review-prepare.mjs` through the printed dispatch command.
  - Existing guards and checks: `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-command-guard.mjs`, `.factory/verification.json` checks `isswf-dispatch` and `isswf-dispatch-guard`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: the `AGENTS` row table, `READ_ONLY_MECHANISMS`, `EVIDENCE_ROUTES`, `LAUNCH_GUARDS`, `reviewBindings`, J001's hook trust flow, and the stand-in adapter and app-server the dispatch tests use.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the codex worker launch and its hook are tested; read-only codex roles are only tested as refused. This job replaces that refusal test.
  - Build: none.
  - Dead code: Knip runs in CI. Export only what a test or another module imports. `readOnlyPending` and its refusal go if no row uses them.
  - Duplicated logic: per-agent differences live in the `AGENTS` row and its tables; the hook's two modes share one decision function.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-command-guard.mjs .`.
  - (r2) `node tests/isswf-handoff.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .` and `node tests/release-package.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`<command>\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion. isswf-security: the attempt's Method application report entry with the read-only boundary and evidence-route analysis of scope items 2 and 3.
- Methodology considered:
  - isswf-writing: not selected: one paragraph per language in an existing section.
  - isswf-interview: not selected: the plan's acceptance and the probe settle the scope.
  - researcher: not selected: the coordinator probed the sandbox, MCP approval and hook tool names.
  - planner: not selected: one mechanism, one route and a hook mode.
  - design principles: selected: one row per agent, no per-agent branches; one hook decision with two modes.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: refusal tests for each denied tool and launch fault, not only the happy path.
  - isswf-debug: not selected: no defect to locate.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-security: selected: the read-only boundary and the evidence route are trust boundaries.
  - isswf-e2e: not selected: the coordinator's real run covers the live launch (criterion 7).
  - isswf-performance: not selected: no measured slowness.
  - isswf-observability: not selected: the run record already carries the launch fields.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one table row per agent and one hook decision; `.agents/roles/references/verification-principles.md` → the RED/GREEN pairs and refusal tests; `.agents/skills/isswf-security/SKILL.md` → the read-only boundary and evidence-route analysis.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The change extends the dispatch's read-only boundary and the reviewer evidence route, trust boundaries.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1, covering A001 and A002; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): ea7700a00bb109c37f6db3f332e2388d0e3f9aa6
- Referenced input paths:
  - Records: `.factory/initiatives/I0121/plan.md`, `.factory/initiatives/I0121/jobs/J001/brief-r4.md`.
  - Code and tests: `tools/isswf-dispatch-core.mjs`, `tools/isswf-codex-launch-core.mjs`, `tools/isswf-codex-guard-hook.mjs`, `tools/isswf-shell-guard.mjs`, `tools/git-evidence-mcp.mjs`, `tools/git-evidence-bindings.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-command-guard.mjs`.
  - Profiles: `.agents/hosts/codex/agents/`.
  - Docs: `docs/en/operations.md`, `docs/es/operations.md`.
  - Read only: `tooling/host-tests/node_modules/@agentclientprotocol/codex-acp/`, `tooling/host-tests/node_modules/@openai/codex/`, `tooling/host-tests/node_modules/acpx/dist/`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0121/plan.md` at the checkpoint.
- Grounding or prior evidence: the I0121 plan Decisions of 2026-12-21; J001's briefs and records; the coordinator probe under Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows not observed (I0115 J003); the live Codex reviewer run is the coordinator's, after GREEN.

## Dependencies and ownership

- Dependencies: J001 (integrated into `initiative/I0121` at ea7700a00bb109c37f6db3f332e2388d0e3f9aa6).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j002-a002`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0121/jobs/J002/A002.md`; A001.md stays as committed.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the effort the dispatch selection gives `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt (A002) ending at the GREEN and docs commits and the attempt record; stop and report if the read-only launch cannot keep the J001 worker tests passing unchanged.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0121-j002-a002`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt (cycle 1 of 3); up to three review rounds and three correction cycles in total (the coordinator skill's grant for a job that changes dispatch or guards with a host boundary), subscription only; one real Codex reviewer run by the coordinator per candidate it checks. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0121` with `isswf-integrate` after a passing review and the real run. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
