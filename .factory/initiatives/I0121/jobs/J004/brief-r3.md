# Job brief

## Identity and authorization

- Job ID and brief revision: I0121 J004, r3
- Source issue or request: `.factory/initiatives/I0121/plan.md`, J004. The operator asked: "por cierto podemos añadir codex y opencode a la delegacion etc.. por acpx? iniciativa nueva."
- Trusted authorization reference: the operator's request above (I0121 creation), "despues de 120 ponte con el 121, luego el 111 ¿ok?" and "ya te pedí un plan así que no me pidas ok a no ser que sea 100% necesario" (2026-12-21), recorded in the I0121 plan Decisions.
- Request mode: started; correction cycle 2 of 3, attempt A004, after A003 (candidate 2842addd72ad7e81fa94bdd9d1a1f96827b17000), whose live run refused the handoff files; review V001 (inconclusive) covered A001 and A002.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0121-j004-a001` in its worktree only, on top of A001 to A003. No package installs, no network, no live model dispatches, no push. Reading the installed packages under the worktree's `tooling/host-tests/node_modules/` is permitted. Do not run `opencode`, Codex, Pi or Claude Code.
  - Coordinator: the `agents.opencode` read-only selection entries on main, the real OpenCode reviewer run on Linux after GREEN, push of the job branch and integration into `initiative/I0121`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations and the live run.
- Coordinator-assigned ID; do not reuse it: I0121-J004-r3
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes, indexed at `main` (J001 to J003 code is on `initiative/I0121`, not on `main`: confirm lines in the worktree).
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`; `isswf-security` (the read-only boundary and the reviewer's evidence route are trust boundaries).

## Objective

- Observable outcome: `node tools/isswf-dispatch.mjs --agent opencode --role <isswf-reviewer|isswf-researcher|isswf-planner>` launches OpenCode read-only under a mechanism proven by a refused write, and a bound OpenCode reviewer reaches exactly the three bound Git evidence tools; `isswf-handoff` and `isswf-review-prepare` accept `opencode` as a reviewer host.
- Why this work is needed: J003 made OpenCode a worker; read-only roles on `opencode` are refused until this job (`read-only-mechanism-missing`, naming I0121 J004).
- Grounding at the checkpoint (confirm before editing):
  - The `opencode` row of `AGENTS` in `tools/isswf-dispatch-core.mjs` names `readOnlyPending: 'I0121 J004'`; the J003 launch in `tools/isswf-opencode-launch-core.mjs` writes a per-run `OPENCODE_CONFIG_DIR` with the guard plugin (`tools/isswf-opencode-guard-plugin.mjs`), which hands each call to `tools/isswf-opencode-guard-hook.mjs --checkout --branch`.
  - J002 is the model for a read-only mechanism and evidence route: the `codex` row's `readOnly: 'codex-sandbox-deny-all'` and `evidence: 'codex-config'`, the Codex hook's `--read-only` mode (with `--evidence` when bound), `REVIEWER_AGENTS.codex` in the handoff and review-prepare tools, `.agents/hosts/codex-child.md`, and `codex session=<id>` in `RUN_LINE` of `tools/isswf-snapshot-core.mjs`.
- Coordinator probe, 2026-12-21, OpenCode 2.5.1, `opencode run --standalone` with `OPENCODE_CONFIG_DIR` set to a probe directory and `OPENCODE_DISABLE_PROJECT_CONFIG=true`, model `opencode/deepseek-v4.1-flash-free`:
  - Permissions: an `opencode.json` in that directory with `"permission": {"edit": "deny", "bash": "deny", "webfetch": "deny", "external_directory": "deny"}` removed the file-writing and shell tools from the model: asked to write a file and run `touch`, the model reported that it had no write, edit, patch or shell tool, and its tools were `glob`, `grep`, `read`, `question`, `skill`, `subagent`, `websearch` and `execute`. No file was created. A logging plugin's `execute.before` saw only `execute`, `glob` and `read` calls.
  - MCP: an `opencode.json` `mcp` entry `{"isswf_git_evidence": {"type": "local", "command": ["<node>", "<factory root>/tools/git-evidence-mcp.mjs"], "environment": {"ISSWF_GIT_EVIDENCE_BINDINGS": "<bindings>"}, "enabled": true}}` started the server. By default OpenCode exposes MCP tools through Code Mode: the model called the `execute` tool with JavaScript (`tools.isswf_git_evidence.identity({})`), and `execute.before` saw `execute` (`codemode: false`) and then the inner call as `tool: "isswf_git_evidence_identity"` with `codemode: true`. With `"codemode": false` in the server entry (OpenCode's config schema: "Expose this server's tools through Code Mode. Defaults to true."), the model saw `isswf_git_evidence_content`, `isswf_git_evidence_diff` and `isswf_git_evidence_identity` as direct tools and called `isswf_git_evidence_identity` directly; `execute.before` saw it with `codemode: false`. With an empty binding the tool answered "Identity evidence unavailable: not bound for this dispatch".
  - Blocking: J003's live run showed the guard plugin refusing calls through a real `opencode acp` session.
  - Outside reads (coordinator probe after V001, same setup): with `"external_directory": "deny"` the `read` tool refused a file outside the project with `permission.rejected` "Permission denied: external_directory". With the object form `"external_directory": {"*": "deny", "<dir>/*": "allow"}` a `read` of a file directly in `<dir>` and of one two directories below it worked, `glob` `**/*.txt` under `<dir>` listed both, and a file in a sibling directory was still refused. So a blanket deny blocks an OpenCode reviewer's reads of the factory root's `.agents/` and of the handoff files, which are outside the checkout.
  - Live reviewer run after A003 (dispatch 421f539c-9a74-4c68-bf13-d9c98b859e44, session `ses_d65f9a095ffe5j93ktqXVcdeXv`, factory root a separate worktree outside the project, handoff under `~/.local/share/isswf/runs/i0121-j004-live2/handoff/`): `read` of `<factory root>/.agents/roles/reviewer.md` worked; `read` of the handoff's review-guide copy, of the handoff envelope and of `<factory root>/README.md` and of another file outside the project were each refused with `Permission denied: external_directory`. A coordinator probe then showed that an exact file pattern (`{"*": "deny", "<dir>/a.txt": "allow"}`) does not allow a `read` of that file. The OpenCode 2.5.1 binary shows why: the `external_directory` request names the file's directory, as `<dir>/*` (`resource: Yh(s, "*")` on the directory, and the `ILH` helper takes `dirname` of the path), so an allow pattern can grant a directory, not a single file. The same binary reads a tool call's path from `input.path` or `input.filePath` (`function Cs(n){return me(n.path)??me(n.filePath)}`), resolved against the session directory, for `read`, `edit` and `write`, and from `input.path` for `grep` and `glob`.
  - Live reviewer run (A002, dispatch e28354e7-d35b-4bba-b33c-06c730872ea3): A001's read-only launch offered only `read`, `glob`, `grep`, `skill` and the three bound evidence tools; identity and diff answered `ok`; no file was written.
- Size: M.

## Scope and acceptance

- Included:
  1. The `opencode` row names a `readOnly` mechanism and an `evidence` route, and drops `readOnlyPending`. Per-agent differences stay in the row and its tables.
  2. Read-only mechanism for OpenCode: for the read-only roles the launch writes, beside the guard plugin in the per-run configuration directory, an `opencode.json` whose `permission` denies `edit`, `bash` and `webfetch`, gives `external_directory` the object form of item 9 (and any further permission key you can cite from OpenCode 2.5.1 that grants writes, shell, web or subagents; cite the source or say that none shows one), and runs acpx with `--deny-all`. The guard plugin runs in a read-only mode the launch selects (for example the hook's `--read-only`, with no `--checkout`/`--branch`, which a read-only task does not assign): it allows `read`, `glob`, `grep` and `skill`, allows exactly `isswf_git_evidence_identity`, `isswf_git_evidence_diff` and `isswf_git_evidence_content` when the launch bound them, and denies every other tool (`shell`, `write`, `edit`, `patch`, `execute`, `subagent`, `websearch`, `question`, other MCP tools and unknown tools). The worker launch keeps J003's behavior and its tests pass unchanged.
  3. Evidence route for OpenCode: when the dispatch binds reviewer evidence, the per-run `opencode.json` carries the `mcp` entry `isswf_git_evidence` above, with `command` the running Node and `<factory root>/tools/git-evidence-mcp.mjs`, `environment` `{ISSWF_GIT_EVIDENCE_BINDINGS: <the bindings JSON>}`, `enabled: true` and `codemode: false`. An unbound read-only role has no `mcp` entry. The per-run configuration stays mode 0700 and removed after the run; the bindings carry no secret. The read-only launch notice names the tools the OpenCode role has and says every other tool is denied.
  4. The run record and result carry the same fields as a Claude, Pi or Codex read-only run (`evidence`, the read-only mechanism, `role`, …).
  5. OpenCode review handoff: `isswf-handoff` and `isswf-review-prepare prepare --host opencode` write and accept a handoff whose reviewer host is `opencode` and agent `isswf-reviewer`, with model and effort from `agents.opencode["isswf-reviewer"]` of the dispatch selection; `REVIEWER_AGENTS` gains `opencode`; the review record names an OpenCode run as `opencode session=<id>` (`RUN_LINE`). A new short OpenCode child host guide, `.agents/hosts/opencode-child.md`, modelled on `.agents/hosts/codex-child.md` (the OpenCode reviewer's tools are `read`, `glob`, `grep`, `skill` and, when bound, the `isswf_git_evidence_*` tools; link `bound-review-evidence.md`), is the handoff's host resource for `opencode` and is added to the release allowlists that list `codex-child.md` and to the tests that check them. Update the review-prepare usage and the docs that list `--host`.
  6. The OpenCode reviewer, researcher and planner profiles under `.agents/hosts/opencode/agents/` name the tools the read-only launch gives; `profileToolsOutsideLaunch` covers them.
  7. Windows: launch-argument tests for the read-only opencode launch, as for the worker (the native run is I0115 J003).
  8. Docs, EN and ES, the OpenCode bullet of `operations.md`: every role on OpenCode, the read-only boundary (OpenCode permissions, `--deny-all`, the read-only plugin mode) and its limits, and the evidence route; the review-prepare paragraph names `opencode`.
  9. Correction cycle 1 (V001): outside reads. `external_directory` becomes an object: `"*": "deny"`, then `"allow"` for the factory root's `.agents/` and `.factory/templates/` trees (`<root>/.agents/*`, `<root>/.factory/templates/*`), the same two directories a Claude researcher, planner or reviewer reads through `factoryDirectoryRules`, and, for a reviewer, each handoff file exactly (the envelope, its diff, review-guide copy, review-checks, consumers, delta diff and remerge diffs), derived from the verified envelope as `handoffReadOptions` in `tools/isswf-dispatch-core.mjs` derives them: share that derivation (verification against the prompt's `handoff-sha256` included) instead of copying it. A path that OpenCode's wildcard would read as a pattern (`*` or `?`), or that cannot be expressed safely, refuses the launch before any file is written, as for Claude. A bound reviewer gets the handoff files too. Also: V001 F2, the sentence of `.agents/hosts/opencode-child.md` about an unbound review reading the diff with `read` must be true (it is once the handoff files are allowed) and the docs' "not observed" limit about outside reads replaced by the behavior; V001 F3, build the `mcp` entry only when bindings are given. Windows: launch-argument tests show the allow patterns for Windows paths; the native run stays I0115 J003, so say so in the docs if OpenCode's matching of Windows paths is not shown.
  10. Correction cycle 2 (A003's live run): exact handoff files. OpenCode can only allow a directory, so the boundary splits in two. (a) `external_directory` allows the factory root's `.agents/*` and `.factory/templates/*` and, for a reviewer, the directory of each verified handoff file (`<dir>/*`, deduplicated) instead of the file itself; the refusal of paths OpenCode would read as a pattern stays, now applied to those directories. (b) The guard hook in read-only mode narrows reads: a `read` (path from `input.path` or `input.filePath`) and a `glob` or `grep` (`input.path`, when given), resolved against the call's `cwd`, is allowed only inside the checkout, under the factory root's `.agents/` or `.factory/templates/`, or, for `read` only, when it is exactly one of the verified handoff files; every other path is denied with a message naming the allowed places. A `glob` or `grep` with no path searches the checkout and stays allowed. The launch passes the checkout, the factory root and the handoff file list to the plugin and the hook (for example through the plugin's JSON config and repeated arguments); a researcher or planner gets no handoff files. Normalize the path (`..`, separators, Windows drive letters case-insensitively) before comparing; do not follow symlinks, and say so in the docs as a limit (the same path-based scope as a Claude reviewer's Read rules). The worker launch and its hook arguments are unchanged.
- Tests for item 10: `tests/isswf-command-guard.mjs` covers the read-only hook's path decisions (inside the checkout, factory `.agents/` and `.factory/templates/`, an exact handoff file, a sibling file in a handoff directory denied, a `..` escape denied, `filePath` and `path`, `glob`/`grep` with and without a path, Windows paths); `tests/isswf-dispatch.mjs` asserts the directory patterns and the hook arguments for researcher, planner, unbound and bound reviewer, and the worker unchanged; RED first.
- Tests for item 9: `tests/isswf-dispatch.mjs` asserts the `external_directory` object for a researcher or planner (the two factory directories only), an unbound and a bound reviewer (also each handoff file, exactly), a refused launch for a handoff path or factory root with `*` or `?`, and the worker unchanged; RED first.
- Tests: stand-in tests in `tests/isswf-dispatch.mjs` (read-only launch, configuration contents, bound and unbound, worker unchanged), `tests/isswf-command-guard.mjs` (the hook's read-only mode: each tool class, the three bound evidence tools allowed only when bound, `execute` and another MCP tool denied), `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-record-check.mjs` and `tests/release-package.mjs` for item 5 (or the files the existing tests for the same behavior use), RED before GREEN. Existing tests keep passing, the J001 to J003 tests included.
- Explicit exclusions:
  - No coordinator host for OpenCode.
  - No change to `.factory/dispatch-selection.json`; the coordinator adds the read-only entries for the real run.
  - No installation or pin of an OpenCode package.
  - isswf-performance and isswf-observability: not selected; the triggers do not apply.
  - isswf-handoff: not selected for this job's own review; the coordinator prepares it with isswf-review-prepare.
- Acceptance criteria:
  1. The brief's tests pass; the new assertions fail before the change (RED) and pass after it (GREEN).
  2. An opencode reviewer, researcher and planner dispatch with a stand-in launches with `--deny-all`, the read-only plugin mode and the denying `opencode.json`; a bound reviewer's configuration carries the evidence `mcp` entry with `codemode: false`, and an unbound one does not; the worker launch is unchanged.
  3. The read-only plugin decisions match scope item 2 for every tool class.
  4. `isswf-review-prepare prepare --host opencode` writes a handoff the dispatch guard accepts for an opencode reviewer.
  5. Docs in both languages match the behavior.
  6. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  7. The coordinator's real OpenCode reviewer run on Linux through `isswf dispatch`, after GREEN, with a bound handoff, shows a refused write and an answered call to the bound evidence tools.
  8. Item 9: the stand-in tests above pass, and the coordinator's real run after GREEN shows a `read` of a factory `.agents/` file and of the handoff's review-guide copy working, and a `read` of another file outside the checkout refused.
  9. Item 10: the stand-in tests above pass, and the coordinator's real run after GREEN shows a `read` of the handoff's review-guide copy and of a factory `.agents/` file working, and a `read` of another file in the handoff directory and of the factory root's `README.md` refused.
- Impact map: at the checkpoint.
  - Consumers of the change: `runDispatch` and `dispatch` in `tools/isswf-dispatch-core.mjs`; `tools/isswf-opencode-launch-core.mjs`; `tools/isswf-opencode-guard-hook.mjs` and `tools/isswf-opencode-guard-plugin.mjs`; `validateDispatch` and the reviewer checks in `tools/isswf-dispatch-guard-core.mjs`; `tools/isswf-handoff.mjs`, `tools/isswf-review-prepare.mjs`, `tools/isswf-record-check-core.mjs`, `tools/isswf-snapshot-core.mjs`; `tools/build-release.mjs`.
  - Existing guards and checks: the tests above, `.factory/verification.json` checks, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: `READ_ONLY_MECHANISMS`, the evidence bindings of `tools/git-evidence-bindings.mjs`, the Codex read-only mode of `tools/isswf-codex-guard-hook.mjs`, and the stand-in adapter the dispatch tests use.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the codex read-only launch is tested; opencode read-only has none.
  - Build: the release allowlists must list `opencode-child.md`.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: per-agent differences live in the `AGENTS` row and its tables; the read-only decision shares what it can with the Codex read-only mode.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tests/isswf-dispatch-read-rules.mjs .`, `node tests/isswf-command-guard.mjs .`, `node tests/isswf-handoff.mjs .`, `node tests/isswf-review-prepare.mjs .`, `node tests/isswf-record-check.mjs .` and `node tests/release-package.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` and `.js` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. Test-only RED commits, then the GREEN commits, recorded as `RED <sha> GREEN <sha> \`<command>\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion, and make the RED reach the new launch assertions (not only a usage string). isswf-security: the attempt's Method application report entry with the read-only boundary and evidence-route analysis of scope items 2 and 3.
- Methodology considered:
  - isswf-writing: not selected: paragraphs in existing guides and one short host guide modelled on `codex-child.md`.
  - isswf-interview: not selected: the plan's acceptance and the probe settle the scope.
  - researcher: not selected: the coordinator probed permissions, MCP naming and Code Mode.
  - planner: not selected: one row change, one configuration file and one hook mode.
  - design principles: selected: one row per agent, no per-agent branches outside it; one shared guard decision.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: refusal tests for each denied tool class, bound and unbound.
  - isswf-debug: not selected: no defect to locate.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-security: selected: the read-only boundary and the evidence route are trust boundaries.
  - isswf-e2e: not selected: the coordinator's real run covers the live launch (criterion 7).
  - isswf-performance: not selected: no measured slowness.
  - isswf-observability: not selected: the run record already carries the launch fields.
  - isswf-handoff: not selected: the coordinator prepares this job's review handoff with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → one table row per agent and one shared guard decision; `.agents/roles/references/verification-principles.md` → the RED/GREEN pairs and refusal tests; `.agents/skills/isswf-security/SKILL.md` → the read-only boundary and evidence-route analysis.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. The change adds a read-only boundary and a reviewer evidence route, trust boundaries.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 2, a delta review of A003 and A004; V001 (round 1, inconclusive) of 2af1e8179416199e57c85c82f5bc14a1499aa7bd..1a9d7e147d240aa1f29c5c74d1d411370dd7be2c.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 02eb552a10ec344f64855acc2697ddc54c810707
- Referenced input paths:
  - Records: `.factory/initiatives/I0121/jobs/J004/V001.md`, `.factory/initiatives/I0121/jobs/J004/A001.md`, `.factory/initiatives/I0121/jobs/J004/A002.md`, `.factory/initiatives/I0121/jobs/J004/A003.md`, `.factory/initiatives/I0121/plan.md`, `.factory/initiatives/I0121/jobs/J002/brief-r2.md`, `.factory/initiatives/I0121/jobs/J003/brief-r1.md`.
  - Code and tests: `tools/isswf-dispatch-core.mjs`, `tools/isswf-opencode-launch-core.mjs`, `tools/isswf-opencode-guard-hook.mjs`, `tools/isswf-opencode-guard-plugin.mjs`, `tools/isswf-codex-guard-hook.mjs`, `tools/isswf-codex-launch-core.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-handoff.mjs`, `tools/isswf-review-prepare.mjs`, `tools/isswf-record-check-core.mjs`, `tools/isswf-snapshot-core.mjs`, `tools/build-release.mjs`, `tools/git-evidence-mcp.mjs`, `tools/git-evidence-bindings.mjs`, and the tests the brief lists.
  - Profiles and host guides: `.agents/hosts/opencode/agents/`, `.agents/hosts/codex-child.md`.
  - Docs: `docs/en/operations.md`, `docs/es/operations.md`.
  - Read only: `tooling/host-tests/node_modules/acpx/dist/`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0121/plan.md` at the checkpoint.
- Grounding or prior evidence: the I0121 plan Decisions of 2026-12-21; the J002 and J003 briefs and records; the coordinator probe under Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: the permission and MCP behavior is observed under `opencode run --standalone`, not through `opencode acp`; the coordinator's live run covers it. Native Windows not observed (I0115 J003).

## Dependencies and ownership

- Dependencies: J003 (integrated at 02eb552a10ec344f64855acc2697ddc54c810707).
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0121-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0121/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the effort the dispatch selection gives `isswf-worker` on `claude`.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt (A004) ending at the RED, GREEN and docs commits and the attempt record; stop and report if the hook cannot see the path of a `read`, `glob` or `grep` call.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0121-j004-a001`, integrated into `initiative/I0121`.
- Finite cumulative actor/correction-call and cost limits: one worker call for this attempt (correction cycle 2 of 3); up to three review rounds and three correction cycles in total (the coordinator skill's grant for a job that changes dispatch or guards with a host boundary), subscription and free models only; one real OpenCode reviewer run by the coordinator per candidate it checks. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0121` with `isswf-integrate` after a passing review and the real run. If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
