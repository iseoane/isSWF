# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J003, r1
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J003. The operator asked: "por cierto podemos añadir codex y opencode a la delegacion etc.. por acpx? iniciativa nueva."
- Trusted authorization reference: the operator's request above (I0121 creation), "despues de 120 ponte con el 121, luego el 111 ¿ok?", "Adelante" and "ya te pedí un plan así que no me pidas ok a no ser que sea 100% necesario" (2026-12-21), and the OpenCode model choice recorded in the I0121 plan Decisions of 2026-12-21 (`opencode/deepseek-v4.1-flash-free`).
- Request mode: started; first attempt.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0121-j003-a001` in its worktree only. No package installs, no network, no live model dispatches, no push. Do not run `opencode`, Codex, Pi or Claude Code.
  - Coordinator: the `agents.opencode["isswf-worker"]` selection entry on main, the real OpenCode worker run on Linux after GREEN, push of the job branch and integration into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the live run.
- Coordinator-assigned ID; do not reuse it: I0121-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001 and J002 code is on `initiative/I0121`, not on `main`: confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`; `isswf-security` (the launch and its guard plugin are a trust boundary).

## Objective

- Observable outcome: `node tools/isswf-dispatch.mjs --agent opencode --role isswf-worker …` launches the installed `opencode acp` through the pinned acpx 0.26.0, with the model and effort from `agents.opencode["isswf-worker"]` in the dispatch selection, passes the same dispatch guard as a Claude, Pi or Codex worker, runs with the isSWF shell and record guards inside OpenCode, and writes the same run record and result.
- Why this work is needed: the operator has OpenCode with OpenCode Zen free models and wants isSWF to delegate to it through acpx, like Claude, Pi and Codex.
- Grounding at the checkpoint (confirm before editing):
  - `tools/isswf-dispatch-core.mjs` `AGENTS` has rows for `claude`, `pi` and `codex`; the `codex` row (J001, J002) is the nearest model: acpx agent, effort option, profile directory and delivery, `LAUNCH_GUARDS` entry `codex-hook`, read-only mechanism `codex-sandbox-deny-all` and evidence route `codex-config`. J001 added `readOnlyPending` and its refusal for a row without a read-only mechanism; J002 removed it when no row used it.
  - The pinned acpx 0.26.0 registry (`tooling/host-tests/node_modules/acpx/dist/agent-registry-*.js`, the `opencode` entry) launches `opencode acp`, preferring the installed binary (`installedArgv: ["opencode", "acp"]`, `preferInstalled: true`) over `npx opencode-ai`. isSWF pins no OpenCode package: the operator's installed `opencode` is used.
  - `tools/isswf-codex-guard-hook.mjs` and `tools/isswf-shell-guard.mjs` (`shellCallDecision`) hold the shared shell-call decision and record-location guard the Codex and Pi workers use.
- Coordinator probe, 2026-12-21, OpenCode 2.5.1 (`/usr/sbin/opencode`, a shell wrapper that sets `OPENCODE_DISABLE_AUTOUPDATE=1` and runs `/usr/lib/opencode/opencode`), model `opencode/deepseek-v4.1-flash-free`, in a scratch Git repository:
  - Plugins: OpenCode 2.5.1 loads V2 plugins only. A plugin module's default export must be `{ id, setup(context) }` ("Plugin must export a default definition with an id and an effect or setup function"); a V1 export (`tool.execute.before` returned from a plugin function) is refused. The V2 API is published as `@opencode/plugin` 2.5.1 (`dist/promise/plugin.d.ts`: `Plugin { id; setup(context) }`; `dist/promise/tool.d.ts`: `ToolHooks["execute.before"]` with `tool`, `input`, `agent`, `sessionID`, `codemode`, registered with `context.tool.hook("execute.before", callback)`). The plugin runs in OpenCode's Bun 1.4.4 runtime.
  - Loading: a plugin file in `$OPENCODE_CONFIG_DIR/plugins/` was loaded (`loading plugin` log line), and the operator's own `~/.config/opencode/plugins/` plugin was not, under `opencode run --standalone`. Without `--standalone`, `opencode run` used the operator's background OpenCode service (`opencode serve --service`) and loaded neither the probe's environment nor its plugin. `opencode acp` has no `--standalone` flag, but an ACP `session/new` ran the plugin's `setup` with the ACP process's environment (the plugin wrote to a path taken from that environment).
  - Blocking: under `opencode run --standalone`, an `execute.before` callback that throws refused the call, and the model saw `{"error":{"type":"unknown","message":"<the thrown message>"}}`: a `shell` call `touch shell.txt` and a `write` call were refused and no file was created; `shell` `git log --oneline -1` ran. The hook saw `tool: "shell"` with `input.command`, and `tool: "write"` with `input.path` (absolute) and `input.content`. Blocking through `opencode acp` with a prompt was not observed: the coordinator's live run after GREEN covers it.
  - Tools: `context.tool.list()` in an ACP session lists `patch`, `edit`, `glob`, `grep`, `generate_image`, `generate_video`, `classify`, `opencode_session_rename`, `opencode_session_move`, `opencode_worktree_create`, `opencode_worktree_list`, `opencode_worktree_remove`, `opencode_models`, `opencode_list_mcp_events`, `opencode_list_mcp_resources`, `opencode_read_mcp_resource`, `question`, `read`, `automation_create`, `automation_list`, `automation_pause`, `automation_resume`, `automation_delete`, `opencode_session_interrupt`, `shell`, `skill`, `subagent`, `webfetch`, `websearch`, `write`.
  - ACP session: `session/new` returns `configOptions` `model` (category `model`, the `opencode/...` ids among its values), `effort` (category `thought_level`, values `low`, `high`, `max`, `default` for this model) and `mode` (`build`, `plan`).
- Size: M.

## Scope and acceptance

- Included:
  1. An `AGENTS` row for `opencode` and everything a row needs: the acpx agent name, how the model and the effort reach the session (the ACP `model` and `effort` config options; confirm how acpx 0.26.0 passes `--model` and `--config-option` and cite it), the role-profile directory and delivery, `LAUNCH_TOOLS`, and the guard host and input shape. Per-agent differences stay in the row and its tables.
  2. A minimum OpenCode version, 2.5.1 (the V2 plugin API this job relies on), checked before launch from `opencode --version` (or the `CODEX_PATH`-like override you choose, named in the docs); an older or unreadable version is refused with a reason naming the minimum. `OPENCODE_PATH` (or the name you choose) selects another `opencode` executable.
  3. The dispatch guard applies to an OpenCode call exactly as to a Claude, Pi or Codex call: selection model and effort, the Override line, brief, plan, checkpoint and base. Tests, RED first: an opencode dispatch with the wrong model, the wrong effort, a missing brief and a mismatched checkpoint is refused with the same condition as for Claude.
  4. Command and record guards inside OpenCode: the launch writes a per-run OpenCode config directory and sets `OPENCODE_CONFIG_DIR` for the child to it. It holds a V2 guard plugin (`plugins/<name>.js`, default export `{ id, setup }`, registering `context.tool.hook("execute.before", …)`) that applies, for each call:
     - `shell`: the shared shell-call decision (`shellCallDecision`, with the task's checkout and branch, as the Codex worker hook);
     - `write`, `edit`, `patch`: the record-location guard to every path the call writes (read the path fields from the probe above and the `@opencode/plugin` or OpenCode tool schema you can cite; refuse a call whose paths cannot be read);
     - `read`, `glob`, `grep`, `skill`: allowed;
     - every other tool (web, subagent, session, worktree, automation, MCP, generation, question, and any unknown tool): denied.
     A denial throws with the guard's reason. Prefer that the plugin hands each call to a Node process running a shared isSWF hook script (as `tools/isswf-codex-guard-hook.mjs` does), so the decision code runs under Node, not Bun; say in the attempt which you chose and why. The plugin and the per-run directory carry no secret. An operator `OPENCODE_CONFIG_DIR` or `OPENCODE_CONFIG_CONTENT` is refused with a clear reason, and the launch sets `OPENCODE_DISABLE_PROJECT_CONFIG` (confirm its meaning from a source you can cite, or say that none shows it) so a checkout's own OpenCode config cannot add plugins or permissions. If the guards cannot be enforced through the launch, the OpenCode worker launch is refused with a reason naming the gap, and you stop and report: do not ship an OpenCode worker without them, and do not weaken the guards for parity.
  5. OpenCode role profiles under `.agents/hosts/opencode/agents/` for the four roles, in the style of the Codex ones, with the tools the OpenCode launch gives. `profileToolsOutsideLaunch` covers them.
  6. A read-only role (`isswf-reviewer`, `isswf-researcher`, `isswf-planner`) on `opencode` is refused before launch with a clear reason that names I0121 J004, through the existing read-only mechanism check (restore the pending mechanism J001 added and J002 removed, or the equivalent), until J004 adds one.
  7. The run record and result have the same fields as a Claude, Pi or Codex run (`agent`, `acpxAgent`, `model`, `effort`, `effortOption`, …), with the OpenCode version where the other rows record their adapter.
  8. The usage line accepts `--agent <claude|pi|codex|opencode>`.
  9. Windows: launch-argument tests for the opencode launch, as for the codex launch (the native run is I0115 J003).
  10. Docs, EN and ES: installation (the installed OpenCode, its minimum version, the OpenCode login, the executable override), operations (`--agent opencode`, the selection entry `agents.opencode["isswf-worker"]`, the guard plugin and its limits, read-only roles pending J004).
- Tests: stand-in tests in `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs` and `tests/isswf-command-guard.mjs` (or the files the existing tests for the same behavior use), RED before GREEN: a stand-in `opencode` for the version check and the launch; the guard plugin's decision for each tool class through the shared hook script (a guarded command denied, a plain command allowed, a record written outside its location denied, an allowed write, `read` allowed, `webfetch`, `subagent` and an unknown tool denied, a call with unreadable paths denied); the plugin module's default export shape. Existing tests keep passing, the J001 and J002 Codex tests included.
- Explicit exclusions:
  - No read-only OpenCode mechanism and no OpenCode evidence route (J004). No coordinator host for OpenCode.
  - No change to `.factory/dispatch-selection.json`; the coordinator adds the opencode entry for the real run.
  - No installation or pin of an OpenCode package.
  - isswf-performance and isswf-observability: not selected; the triggers do not apply.
  - isswf-handoff: not selected; the coordinator prepares the review with isswf-review-prepare.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-command-guard.mjs .` pass. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. An opencode worker dispatch with a stand-in launches through the pinned acpx with the opencode agent, model and effort from the selection, `OPENCODE_CONFIG_DIR` set to the per-run directory with the guard plugin, and writes the run record and result with the same fields as the other agents.
  3. Guard refusals for opencode match Claude's for the same faults, and no opencode call can pass the guard unchecked.
  4. The guard plugin's decisions match scope item 4 for every tool class, through the shared decision.
  5. An OpenCode older than 2.5.1, or an operator `OPENCODE_CONFIG_DIR` or `OPENCODE_CONFIG_CONTENT`, is refused before launch.
  6. A read-only role on opencode is refused before launch, naming J004.
  7. Docs in both languages match the behavior.
  8. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  9. The coordinator's real OpenCode worker run on Linux through `isswf dispatch`, after GREEN, writes a finished run record in which the guard plugin denies a guarded command and the worker commits on its assigned branch; the worker does not run OpenCode.
- Impact map: at the checkpoint.
  - Consumers of the change: `runDispatch` and `dispatch` in `tools/isswf-dispatch-core.mjs`; the launch preparation next to `prepareCodexHookLaunch` in `tools/isswf-codex-launch-core.mjs` (or a sibling module); `tools/isswf-shell-guard.mjs`; `tools/isswf-codex-guard-hook.mjs` (or a shared hook script both use); `validateDispatch` and `selectionEntry` in `tools/isswf-dispatch-guard-core.mjs`; `tools/isswf-dispatch.mjs` usage; `tools/build-release.mjs` if the plugin or profiles must ship.
  - Existing guards and checks: `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-command-guard.mjs`, `tests/release-package.mjs`, `.factory/verification.json` checks `isswf-dispatch` and `isswf-dispatch-guard`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: the `AGENTS` row table, `READ_ONLY_MECHANISMS`, `LAUNCH_GUARDS`, `shellCallDecision`, the record-location guard, and the stand-in adapter the dispatch tests use.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the claude, pi and codex launches are tested; opencode has none.
  - Build: none; check whether new files must be added to the release allowlists.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: per-agent differences live in the `AGENTS` row and its tables; the guard decision is shared, not copied into the plugin.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .` and `node tests/isswf-command-guard.mjs .`.
  - `node tests/release-package.mjs .` if the release allowlists change.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` and `.js` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`<command>\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion. isswf-security: the attempt's Method application report entry with the guard plugin and launch-environment analysis of scope items 2 and 4.
- Methodology considered:
  - isswf-writing: not selected: paragraphs in existing guides.
  - isswf-interview: not selected: the plan's acceptance, the operator's model choice and the probe settle the scope.
  - researcher: not selected: the coordinator probed the plugin API, loading, blocking, tool ids and session options.
  - planner: not selected: one row, one launch preparation and one plugin.
  - design principles: selected: one row per agent, no per-agent branches outside it; one shared guard decision.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: refusal tests for each denied tool class and launch fault, not only the happy path.
  - isswf-debug: not selected: no defect to locate.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-security: selected: the launch environment and the guard plugin are a trust boundary.
  - isswf-e2e: not selected: the coordinator's real run covers the live launch (criterion 9).
  - isswf-performance: not selected: no measured slowness.
  - isswf-observability: not selected: the run record already carries the launch fields.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one table row per agent and one shared guard decision; `.agents/roles/references/verification-principles.md` → the RED/GREEN pairs and refusal tests; `.agents/skills/isswf-security/SKILL.md` → the guard plugin and launch-environment analysis.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The change extends the dispatch guard and launch, a trust boundary.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4234661b8ce18b49e1a60399071b98993ddcfb6d
- Referenced input paths:
  - Records: `.factory/initiatives/I0121/plan.md`, `.factory/initiatives/I0121/jobs/J001/brief-r4.md`, `.factory/initiatives/I0121/jobs/J002/brief-r2.md`.
  - Code and tests: `tools/isswf-dispatch-core.mjs`, `tools/isswf-codex-launch-core.mjs`, `tools/isswf-codex-guard-hook.mjs`, `tools/isswf-shell-guard.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-dispatch.mjs`, `tools/build-release.mjs`, `tests/isswf-dispatch.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-command-guard.mjs`, `tests/release-package.mjs`.
  - Profiles: `.agents/hosts/codex/agents/`.
  - Docs: `docs/en/installation.md`, `docs/es/installation.md`, `docs/en/operations.md`, `docs/es/operations.md`.
  - Read only: `tooling/host-tests/node_modules/acpx/dist/`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0121/plan.md` at the checkpoint.
- Grounding or prior evidence: the I0121 plan Decisions of 2026-12-21; the J001 and J002 briefs and records; the coordinator probe under Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: the `@opencode/plugin` package is not installed in the repository; its types are quoted above from the coordinator's probe. Native Windows not observed (I0115 J003). Blocking through `opencode acp` is observed only in the coordinator's live run after GREEN.

## Dependencies and ownership

- Dependencies: J001 (integrated into `initiative/I0121`); J002 (integrated at 4234661b8ce18b49e1a60399071b98993ddcfb6d).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0121/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the effort the dispatch selection gives `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record; stop early under scope item 4 if the guards cannot be enforced.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0121-j003-a001`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt; up to three review rounds and three correction cycles in total (the coordinator skill's grant for a job that changes dispatch or guards with a host boundary), subscription and free models only; one real OpenCode worker run by the coordinator per candidate it checks. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0121` with `isswf-integrate` after a passing review and the real run. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
