# I0121: Codex and OpenCode as isSWF dispatch agents through acpx

Type: feature

Integration: initiative-branch

## Decisions

- 2026-12-21: Created at the operator's request, during I0120: "por cierto podemos añadir codex y opencode a la delegacion etc.. por acpx? iniciativa nueva." Not started: jobs wait for the operator's start and run after I0120, one job at a time.
- 2026-12-21: The operator moved the native Windows runs to I0115 ("la parte de windows metelos en 115 para hacerlo todo de una"), as I0115 J003. I0121 covers Windows through launch-argument tests only.
- 2026-12-21: Grounding.
  - `tools/isswf-dispatch-core.mjs` `AGENTS` (line 37) has rows only for `claude` and `pi`. Each row names the acpx agent, the effort option, the role-profile directory and delivery, the guard host and input shape, the reviewer evidence route (`acp-mcp` or `pi-extension`) and a proven read-only mechanism (`acpx-mode-deny` or `pi-profile-settings`, `READ_ONLY_MECHANISMS` near line 757). `GUARD_INPUTS` and `LAUNCH_TOOLS` (near line 619) are per host. The `tools/isswf-dispatch.mjs` usage line accepts `--agent <claude|pi>`.
  - `tools/isswf-acpx-pins.mjs` pins acpx 0.26.0 and the adapters `@agentclientprotocol/claude-agent-acp` 0.117.1 and `pi-acp` 0.0.36.
  - The pinned acpx 0.26.0 registry (`dist/agent-registry-*.js`) already defines `codex`, launched through `@agentclientprotocol/codex-acp` (range `^1.1.5`, installed bin `codex-acp`), and `opencode`, launched as `opencode acp` with the installed binary preferred over `npx opencode-ai`.
  - Role profiles exist only under `.agents/hosts/claude/agents` and `.agents/hosts/pi/agents`.
  - On the operator's machine: `codex-cli` 0.177.4 (Codex subscription, used in Pi) and `opencode` 2.5.1 with OpenCode Zen free, with no Go subscription.
- 2026-12-21: The operator set the order "despues de 120 ponte con el 121, luego el 111 ¿ok?": I0121 starts once I0120 is closed, and I0111 follows I0121.

- 2026-12-21: Started J001 in parallel with I0120's closing check (operator: "pues adelante y ya sabe si puedes paralelizar adelante!"), which replaces the wait for I0120's close in the Decision above; I0121 still runs one job at a time.
- 2026-12-21: Operator answers for J001.
  - Lockfiles: one-off permission ("Permiso puntual") for the coordinator to run `npm install --package-lock-only --ignore-scripts` in `delegation/` and `tooling/host-tests/` to pin `@agentclientprotocol/codex-acp`, committed on the job branch before the worker starts. If the shell command guard refuses it, the operator runs it.
  - Codex worker selection for the real run: model `gpt-6.2-sol`, effort `high`.
  - Adapter version: `@agentclientprotocol/codex-acp` 2.16.1. Its ACP protocol version is 1, as in acpx 0.26.0, and it depends on `@openai/codex` ^0.178.0, which ships its native binary through optional dependencies and needs no install script. 1.13.1, inside acpx's registry range `^1.1.5`, depends on `@openai/codex` ^0.156.1, older than the operator's codex-cli 0.177.4. Both read `CODEX_PATH`. Fallback if the real run fails on the protocol: 1.13.1 with `CODEX_PATH` set to the installed Codex.
  - Codex home: `omarchy-agent-account-home codex` prints nothing on the operator's machine, so `CODEX_HOME` stays unset and Codex uses `~/.codex`, the account the operator uses.
- 2026-12-21: J001 A001 stopped blocked at scope item 5: no verified way to give a Codex worker the command and record guards. The operator chose a coordinator probe ("Sondeo y decido"). The probe, with the operator's Codex login: a PreToolUse command hook passed as a Codex session flag is skipped silently while untrusted, and runs and blocks shell (`Bash`) and file-edit (`apply_patch`) calls when its trust is passed as a session flag too (`hooks.state` with the `currentHash` from `codex app-server` `hooks/list`), without changing `~/.codex/config.toml`. So J001 continues under brief r2 with a Codex guard hook adapter (correction cycle 1 of 2, worker A002 on Claude Sonnet).
- 2026-12-21: J001 A002 finished complete. The coordinator's live Codex worker run (selection `agents.codex["isswf-worker"]` = `gpt-6.2-sol` `high`, committed on main) launched through codex-acp 2.16.1, and the guard hook denied `npm install left-pad`, but the worker could not commit: Codex's `workspace-write` sandbox keeps the linked worktree's Git directory and `.agents/` read-only even when they are granted as writable roots. The operator chose to launch the Codex worker without the OS sandbox (`danger-full-access`), with the guard hook as its boundary, as Claude and Pi workers have ("Sin sandbox + hooks"). Brief r3, correction cycle 2 of 2, implemented inline by the coordinator as A003.
- 2026-12-21: J001 A003 complete; the second live Codex run committed under `danger-full-access` and the hook denied `npm install`. Review V001 (A002 and A003) failed: the Codex hook lacked the Pi worker guard's branch, plan-commit, verification-commit, records-push and integration-gate checks (F1), and the docs claimed parity (F2). The coordinator skill grants this job three correction cycles (dispatch and guards with a host boundary), not the two r1 to r3 stated. Brief r4, correction cycle 3 of 3, worker A004.
- 2026-12-21: J001 A004 complete. Third live Codex worker run (dispatch 459352d0-afda-4e6a-9733-5385d5b22da6, `gpt-6.2-sol` `high`, sandbox `danger-full-access`) at d67431be: `apply_patch` and a commit on the assigned branch worked, the hook denied `npm install left-pad`, and a direct hook call refused a commit on a branch off the assignment. A switch and a commit in the same shell call are allowed by the shared `checkBranch`, as for Pi and Claude workers. Review V002 (round 2, delta from 220ed961 to 47ebcbde) passed; the coordinator replayed all seven RED/GREEN pairs with the worktree's own installs.
- 2026-12-21: J001 integrated and closed. The operator started J002 ("Adelante"). Coordinator probe with Codex 0.178.0 (`codex exec`): with `sandbox_mode = "read-only"` a shell write fails on the read-only file system and an `apply_patch` is not applied (its approval cannot be given); an MCP server in `mcp_servers` starts, but its tool call is cancelled in exec mode unless the server table sets `default_tools_approval_mode = "approve"`, and then it reaches `tools/git-evidence-mcp.mjs`; a session-flag PreToolUse hook sees the call as `mcp__isswf_git_evidence__identity`. codex-acp 2.16.1 passes every `CODEX_CONFIG` key except `hooks` and `projects` as the session config and merges ACP `mcpServers` into its `mcp_servers`. Brief r1: read-only sandbox, acpx `--deny-all` and a read-only hook mode; evidence through a `CODEX_CONFIG` MCP server table. Worker A001 on Claude Sonnet.
- 2026-12-21: J002 A001 complete (dispatch 7d0cb6ed-e6c2-40be-bb2f-aa2193243cc6): the codex row has a read-only mechanism and an evidence route, with job tier exit 0 at b6901822. It reports that `isswf-handoff` and `isswf-review-prepare` know only the `claude` and `pi` reviewer hosts and that there is no Codex child host guide, so a bound Codex reviewer, which acceptance needs, cannot get a handoff. That is inside J002's acceptance, so it is correction cycle 1 of 3 (brief r2, worker A002), not a new job; one review round then covers A001 and A002.
- 2026-12-21: J002 A002 complete (dispatch 4902e77d-95d1-4a6b-8358-46e19266b987, candidate 725461e4). Live Codex reviewer run ecbe5a77-4288-4625-8eb6-80e523130ee5 at 725461e4 (`gpt-6.2-sol` `high`, bound handoff for bfbd4749..725461e4, `--acpx` the worktree's pinned acpx because the default isSWF acpx has no codex-acp): the three evidence tools answered `ok`, `touch` failed on the read-only file system, and no file was created; the model did not try `apply_patch`, so its refusal was not observed live. The coordinator replayed the five RED/GREEN pairs by hand (the automatic replay reports deps-lock-differs). Review V001 (A001 and A002, Claude Opus) passed with one docs suggestion, F1, which the coordinator fixed as A003 (ac94884d, job tier exit 0 in 260 s); a delta review V002 covers it.
- 2026-12-21: J002 integrated (9b5690c6) and closed after the operator approved the gate-tamper flags (quality budget, the Codex hook and dispatch-guard reviewer additions, the handoff and record-check `codex` host, `.agents/hosts/codex-child.md` and the release allowlist). For J003 the operator chose the OpenCode Zen model `opencode/deepseek-v4.1-flash-free` for the real worker run; the effort follows what the adapter supports.
- 2026-12-21: J003 started (operator: "ya te pedí un plan así que no me pidas ok"). Coordinator probe with OpenCode 2.5.1 and `opencode/deepseek-v4.1-flash-free`: OpenCode loads only V2 plugins (`{ id, setup }`, `context.tool.hook("execute.before", …)`) from `$OPENCODE_CONFIG_DIR/plugins/`; a throwing hook refused a `shell` `touch` and a `write` under `opencode run --standalone`, and `git log` ran; without `--standalone`, `opencode run` used the operator's background service and ignored the caller's environment; an `opencode acp` session ran the plugin's `setup` with its own environment. Blocking through `opencode acp` is left to the coordinator's real run. Brief r1: a per-run `OPENCODE_CONFIG_DIR` with a guard plugin that hands calls to the shared shell and record guards, minimum OpenCode 2.5.1, read-only roles refused until J004. Worker A001 on Claude Sonnet.
- 2026-12-21: J003 A001 complete (dispatch adf40274-8de7-422a-8347-7fffef371ec3, Claude Sonnet, candidate 26c3fedd, job tier exit 0 in 265 s). The coordinator's first real OpenCode launch was refused with `opencode-version-unreadable`: OpenCode 2.5.1 prints `opencode v2.5.1`. The coordinator fixed the parser as A002 (RED 6cce91d1, GREEN bd3699bb, job tier exit 0 in 282 s) and the live run (dispatch 16f088be-9568-438b-b8bc-2d53ff599081, `opencode/deepseek-v4.1-flash-free` `high`, selection 9a05361f on main) wrote and committed on its branch, while the plugin refused `npm install left-pad` and `webfetch`; a switch and a commit in one shell call ran, as for the other agents, and a direct hook call then refused a commit off the assigned branch. Review V001 (Claude Opus) passed with three suggestions: F1 and F2 (docs) fixed by the coordinator as A003, F3 (RED of pair 3 does not reach the launch assertions) answered with a negative control and the coordinator's replay of all pairs; a delta review V002 covers A003.
- 2026-12-21: J003 V002 (delta 16477fdb..885f8cea, Claude Opus) passed with one record suggestion (a start time in A003), left unfixed. Next: integrate J003.
- 2026-12-21: J003 integrated and closed (15df0f88) after the operator approved the gate-tamper flags and the `.agents/hosts/opencode/agents/` profiles ("Aprobar"). Next: J004, OpenCode read-only roles.
- 2026-12-21: J004 started (operator: "ya te pedí un plan así que no me pidas ok"). Coordinator probe with OpenCode 2.5.1 (`opencode run --standalone`, per-run `OPENCODE_CONFIG_DIR`): an `opencode.json` `permission` denying `edit`, `bash`, `webfetch` and `external_directory` removed the write, edit, patch and shell tools from the model and no file was created; a local MCP server is reached through the Code Mode `execute` tool by default, and with `"codemode": false` the evidence tools are direct (`isswf_git_evidence_identity`, `_diff`, `_content`) and the plugin hook sees them by those names. Brief r1: permission deny plus acpx `--deny-all` and a read-only guard plugin mode, the evidence route as an `opencode.json` `mcp` entry with Code Mode off, and the `opencode` reviewer host for handoff from the start. Worker A001 on Claude Sonnet.
- 2026-12-21: J004 A001 complete (dispatch b8415153-68a1-4cfc-b5c8-3e3e7da05ce9, Claude Sonnet, candidate 0d73c2c1, job tier exit 0). Live OpenCode reviewer run e28354e7-d35b-4bba-b33c-06c730872ea3 (`opencode/deepseek-v4.1-flash-free` `high`, bound handoff for 523329f2..0d73c2c1, selection 3f23e328 on main): only `read`, `glob`, `grep`, `skill` and the three evidence tools were offered, identity and diff answered `ok`, and nothing was written; direct hook calls denied `write`, `shell` and `execute`. The coordinator fixed a stale agent list in the delegation-route refusal as A002 (f4b4e65f, job tier exit 0 in 273 s). Review V001 (Claude Opus) was inconclusive: F1, the blanket `external_directory: deny` may block reads outside the checkout. A coordinator probe confirmed it (`Permission denied: external_directory`) and showed that the object form `{"*": "deny", "<dir>/*": "allow"}` allows reads under `<dir>` only. That is inside J004's acceptance (a working OpenCode reviewer), so it is correction cycle 1 of 3 (brief r2, worker A003) with V001 F2 and F3, not a new job.
- 2026-12-21: J004 A003 complete (dispatch 28faafda-d1e6-4be5-b600-58996564ddf4, candidate dbaa5c80, job tier exit 0 in 275 s): `external_directory` allows the factory `.agents/` and `.factory/templates/` and each handoff file. The coordinator's live run (dispatch 421f539c-9a74-4c68-bf13-d9c98b859e44, factory root outside the project) read a factory `.agents/` file and was refused the factory `README.md` and an unrelated outside file, but was also refused the handoff files: OpenCode 2.5.1 asks `external_directory` for a file's directory (`<dir>/*`), so an exact file pattern never matches (confirmed by a probe and in the binary). Correction cycle 2 of 3 (brief r3, worker A004): allow the handoff files' directories in OpenCode and narrow `read`, `glob` and `grep` paths to the exact handoff files in the guard hook, the same scope as a Claude reviewer.
- 2026-12-21: The I0120 retrospective (`.factory/retrospectives/2026-12-21-i0120.md`) returned P1-P3; the coordinator adopted each after checking its source. Asked whether to accept them, the operator answered "Ok añadelos a 121": jobs J005-J007, run after J004 in plan order through review and integration into `initiative/I0121`, under the existing start.
- 2026-12-21: The operator: "cambia todos los modelos a su nueva version 5.6, es decir si era sonnet 5.5 medium ahora es sonnet 5.6 medium, etc.." and "Y además esos son los nuevos por defecto!". The coordinator first selected `claude-sonnet-5-6` and `claude-opus-5-6` (c66c2d95) after a probe that did not pass an effort. That was wrong: the first dispatch with it (71c49478-ea74-45db-af4f-7cb1a6a6e87d, review V002 of J004) failed before the model ran, with `Unknown config option: effort`, because the pinned adapter 0.117.1 does not advertise the 5.6 models and offers no effort for them. The installed Claude Code executable gave the same error, and `ANTHROPIC_DEFAULT_SONNET_MODEL`/`ANTHROPIC_DEFAULT_OPUS_MODEL` still ran 5.5. The aliases `sonnet` and `opus` (5.5) are therefore selected again until J005 moves the adapter pin and then the selection and the setup preset to 5.6. The failed dispatch consumed no review round.
- 2026-12-21: J004 A004 and A005 complete; live run 3 (29a46eda-0408-41f3-ab3f-e6b4b8cff00f) met acceptance 9. Review V002 (delta 7b226956..20f05a6f, dispatch 2c8f2715-07fa-40c9-80de-49707f26ed38, Claude Opus 5.5) passed with two information findings, neither needing a change. Next: integrate J004.
- 2026-12-21: Published sources checked for J005. The 5.6 models arrive with Claude Code 2.1.354 (its changelog), which the Claude Agent SDK 0.3.354 matches (published 18:19Z). The latest adapter, 0.119.0 (14:36Z), pins SDK 0.3.353 exactly, so it predates them; J005 needs an adapter release with SDK 0.3.354 or later. The earlier try with the installed Claude Code used 2.1.346, which predates them too.
- 2026-12-21: Told that no published adapter supports the 5.6 models yet, the operator answered "sigamos como estamos a ver si cerramos la 121 y luego si eso actualizo claude code". The Claude roles stay on 5.5 for this initiative, and the 5.6 part leaves J005 for the proposal below.
- 2026-12-21: The operator approved the J004 gate-tamper flags and `.agents/hosts/opencode/` profiles ("Aprobar"), and then every remaining integration of this initiative: "Todas las integraciones de 121 quedan aprobadas". The coordinator does not ask again per job.
- 2026-12-21: J005 grounding: `docs/en/workflow.html` and `docs/es/workflow.html` are generated by `tooling/maintenance/workflow-flow.mjs`, whose `--check` fails when a file differs from its output, so the format step the retrospective adopted (it took them for hand-written) would break that check. J005 excludes HTML from oxfmt in `.oxfmtrc.json`, the alternative P1 names for generated files; CI and the job tier never format HTML. Size XS, coordinator inline.
- 2026-12-21: The operator: "Los workflows por cierto hay que revisarlos porque creo que no están reflejando todas las referencias, skills, principios de las que hacen uso". The coordinator compared `docs/diagrams/flow.json` with the tracked `.agents/**/*.md` files: no stale link, but the diagram does not cite the skills isswf-e2e, isswf-observability and isswf-handoff, the coordinator references dispatch, review-dispatch, records, integration, closing, recovery and issues, the references tdd, worktrees and retrospective, or any host guide. Asked where to fix it, the operator chose "J008 en la I0121".
- 2026-12-21: The operator: "Si puedes paralelizar adelante". J006 and J008 change different files, so they run at the same time as the end of J005, each in its own worktree, and now depend on J004 only. J007 stays after J006, because both change `tools/isswf-review-prepare.mjs` and its test.
- 2026-12-21: J008 A001 complete (dispatch 85c2d33a-8762-48d4-8618-ca709ab76afc, Claude Sonnet, candidate b610a8ee, job tier exit 0 in 379 s). The coordinator's visual check at b610a8ee with headless Chromium captured the coordinator, brief and reviewer steps of both pages at 1400 px, each with its last question open, and viewed each step in one language only: the coordinator step in English, the brief and reviewer steps in Spanish. Those, the Spanish page at 390 px and the top 900 px of both images show no overflow and no wall of text. Two Spanish arrow labels ("corregir", "todo claro") touch a line or a box; the job did not change the arrows or that layout. The J006 A001 worker (dispatch d9ec6b87-0eb1-4b54-8673-4753c3cf1ffd) stopped at the 30-minute limit with its code committed (950a7495) and no attempt record; the coordinator verifies that code and completes the record instead of using another call.
- 2026-12-21: J007 merged into `initiative/I0121` after V001 passed, and pull request #96 opened. Its CI run 50905216606 failed only on windows-latest: three OpenCode launch cases of `tests/isswf-dispatch.mjs` (J004) start a POSIX stand-in there. The coordinator corrects them in J007, the open last job, as A003 under brief r2 (correction cycle 1 of 2), as I0108 J046 did, instead of adding a job.
- Operator 2026-12-21: retrospective accepted. Answer: "Haz la retro de 121 antes de parar". Record `.factory/retrospectives/2026-12-21-i0121.md`, analyzed by an `isswf-researcher`.

## J001

- Status: completed
- Size: M, Codex worker dispatch
- Objective: `isswf-dispatch --agent codex --role isswf-worker` launches Codex through the pinned acpx and the pinned `codex-acp` adapter, with its model and effort from the dispatch selection, and writes the same run record and result as a Claude or Pi worker run
- Depends on: None
- Brief: [brief-r4.md](jobs/J001/brief-r4.md)
- Blocker: None.
- Next step: None.

### Acceptance

- An `AGENTS` row and guard input for `codex`, a pinned `codex-acp` version in `tools/isswf-acpx-pins.mjs` and `tooling/host-tests`, Codex role profiles, and install steps in the docs in both languages. A read-only role on `codex` is refused with a clear reason until J002. Stand-in tests for the launch, the record and the refusal. One real worker run on Linux recorded as evidence; Windows launch arguments covered by tests, and the native Windows run is I0115 J003.

### Evidence

- V002 pass (round 2, delta 220ed961..47ebcbde); job tier at 06cfcc71 exit 0 in 248 s; live Codex run 459352d0 (danger-full-access, hook denial, commit); coordinator replay of 7 RED/GREEN pairs
- merge risk: medium (V002)

## J002

- Status: completed
- Size: M, Codex read-only roles
- Objective: Codex runs the reviewer, researcher and planner roles under a read-only mechanism proven by a refused write, and a Codex reviewer reaches the bound Git evidence tools
- Depends on: J001
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The `readOnly` mechanism and `evidence` route for `codex` are named from the adapter's actual behavior, with the source cited. A real Codex reviewer run shows a refused write and a call to the bound evidence tools. Tests and docs in both languages.

### Evidence

- V002 pass (round 2, delta 725461e4..82271a44) after V001 pass; job tier at ac94884d exit 0 in 260 s; live Codex reviewer run ecbe5a77 (read-only write refused, three evidence tools ok); coordinator replay of 5 RED/GREEN pairs
- merge risk: medium (V002)

## J003

- Status: completed
- Size: M, OpenCode worker dispatch
- Objective: `isswf-dispatch --agent opencode --role isswf-worker` launches the installed `opencode acp` through the pinned acpx, with its model and effort from the dispatch selection, and writes the same run record and result as the other agents
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- An `AGENTS` row and guard input for `opencode`, a required minimum OpenCode version checked before launch, OpenCode role profiles, and install steps in the docs in both languages. A read-only role on `opencode` is refused until J004. Stand-in tests. One real worker run on Linux recorded as evidence; Windows launch arguments covered by tests, and the native Windows run is I0115 J003.

### Evidence

- V002 pass (round 2, delta 16477fdb..885f8cea) after V001 pass; job tier at 24504671 exit 0 in 286 s; live OpenCode worker run 16f088be (write and commit ok, npm install and webfetch refused by the guard plugin); coordinator replay of 4 RED/GREEN pairs and a negative control
- merge risk: medium (V002)

## J004

- Status: completed
- Size: M, OpenCode read-only roles
- Objective: OpenCode runs the reviewer, researcher and planner roles under a read-only mechanism proven by a refused write, and an OpenCode reviewer reaches the bound Git evidence tools
- Depends on: J003
- Brief: [brief-r3.md](jobs/J004/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The `readOnly` mechanism and `evidence` route for `opencode` are named from OpenCode's actual behavior, with the source cited. A real OpenCode reviewer run shows a refused write and a call to the bound evidence tools. Tests and docs in both languages.

### Evidence

- V002 pass (round 2, delta 7b226956..20f05a6f); job tier at 20f05a6f exit 0 in 292 s; live OpenCode reviewer run 29a46eda (outside reads and writes refused, evidence identity ok); coordinator replay of 3 RED/GREEN pairs
- merge risk: high (V002)

## J005

- Status: completed
- Size: XS, one ignore pattern and one brief-template rule
- Objective: A bare `oxfmt --check` passes on the repository, and the job-brief template asks for each check as one complete backticked command with its paths inside (I0120 retrospective P1)
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `.oxfmtrc.json` ignores HTML files, the three docs pages stay byte-identical, and `oxfmt --check` with no paths exits 0; the "Checks and expected evidence" field of `.factory/templates/job-brief.md` states the one-span rule, and any test pinning that template is updated.

### Evidence

- V001 pass (round 1, cef503f3); job tier at b8133ea7 exit 0 in 297 s, later commit adds only the record; merge risk: low (V001)
- merge risk: low (V001)

## J006

- Status: completed
- Size: S, job-tier row in the review checks block
- Objective: The review checks block no longer lists the job-tier verify as `not-eligible`; it reports whether a job-tier stamp covers the candidate (I0120 retrospective P2)
- Depends on: J004
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A brief that lists `isswf-verify ... --tier job` with a `<worktree>` placeholder yields a stamped or not-stamped row instead of `not-eligible` (`tools/isswf-review-checks-core.mjs` `SHELL_SYNTAX` and `selectChecks`); other placeholder commands keep their skip; tests cover both stamp states; Linux and Windows paths considered.

### Evidence

- V001 pass (round 1, 7743ffea..93fde62f); job tier at 950a7495 exit 0 in 325 s; coordinator reproduced the RED at 37f1a2b9 for the three test files
- merge risk: medium (V001)

## J007

- Status: completed
- Size: S, attempt record in the review candidate
- Objective: `isswf-review-prepare` refuses a candidate that does not hold the job's latest attempt record, instead of preparing a handoff with "Attempt under review: none" (I0120 retrospective P3)
- Depends on: J006
- Brief: [brief-r2.md](jobs/J007/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The attempt under review is read from the candidate (as `candidateAttempts` does) rather than the working directory (`latestAttempt`, `tools/isswf-review-prepare.mjs`), and a candidate without the latest attempt record known to the job branch is refused with a clear code; a records-only correction path still works; tests cover the refusal and the accepted case.

### Evidence

- V001 pass (medium); V002 pass (round 2, delta dfba5f3c..cc17c938); job tier at 89c3d1a2 exit 0 in 279 s; pull request #96 merged as 3d467ced with CI run 50910559972 green at 9a4978f7e910e72f19bc85636c75292249794f21
- merge risk: low (V002)

## J008

- Status: completed
- Size: M, workflow diagram content in two languages and a coverage check
- Objective: The workflow diagram names every skill, role, reference and host the flow uses, in English and Spanish, and a check fails when one is missing
- Depends on: J004
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `docs/diagrams/flow.json` cites, at the step that uses it, each resource of the coordinator's optional methodology trigger table, each coordinator reference, each role and its references, and the four agents (Claude, Pi, Codex, OpenCode); the texts match what the cited files say, in both languages. A check compares the tracked skills, roles and references with the diagram and fails on one that is neither cited nor excluded with a reason, and on a citation of a missing file. The pages and SVG files are regenerated, `workflow-flow.mjs --check` passes, and a visual check of both pages shows no overflow or overlap.

### Evidence

- V001 pass at dcea024f5945bdf28ded1e38415ee6026ff63ca2; job tier exit 0 at b610a8ee35c3af375d69d17910601e7d8c5ebee6 (stamp); RED and GREEN reproduced by the coordinator; visual check of both pages and images
- merge risk: low (V001)

## Proposals

- Move the Claude roles to the 5.6 models with unchanged efforts, and make them the defaults (the operator asked for both on 2026-12-21). It needs a `claude-agent-acp` release with Claude Agent SDK 0.3.354 or later, or an updated Claude Code (2.1.354 or later) shown to work through the adapter. Prove it first with a probe that passes both model and effort and reads `model_usage`; then change the `claude` entries of `.factory/dispatch-selection.json`, the Claude column of the preset in `.agents/skills/isswf-setup/SKILL.md` and the test that pins it, `tests/host-portability.mjs`. Accepted 2026-12-21 by the operator as a future action: "sigamos como estamos a ver si cerramos la 121 y luego si eso actualizo claude code".
