# Claude Code host delegation

Use this guide when coordinating in Claude Code on native Windows or Linux. Shared methodology stays in `.agents/skills/` and `.agents/roles/`. Every delegation to `isswf-worker`, `isswf-reviewer`, `isswf-researcher` or `isswf-planner` uses `isswf dispatch` (`node <factory-root>/tools/isswf-dispatch.mjs`). Direct `Agent`-tool dispatch of an isSWF role, a raw `acpx` shell command and a retired launcher are refused by the plugin hook; Pi and its `subagent` tool are not a fallback.

## Setup model choices

Discover the current host's supported native models and efforts without provider calls or reading credential contents. Reuse approved choices and record only missing decisions in the existing project's `project-setup.md` under `Claude Code model selection`. Pi provider IDs and `.factory/models.json` do not configure Claude. Setup selection is a preference, not assignment approval or evidence of subscription coverage.

During explicit setup:

- **Offer the preset.** Offer the [portable factory preset](../skills/isswf-setup/SKILL.md#confirm-portable-factory-defaults) and confirm acceptance or customization before applying it. Preserve approved existing choices unless replacement is explicitly requested.
- **Shipped default.** The shipped thin role profiles use `model: inherit` before setup; this is not the confirmed factory preset or proof of actual identity.
- **Apply.** Apply accepted model and effort through `<selected-state>/dispatch-selection.json`, verifying support separately for the coordinator and each child. Global effort is not evidence of per-role effort.
- **Unpersisted effort.** If the host cannot persist a requested per-role effort, record that preference in the setup record and pass the approved value in the dispatch selection or a one-call `Override:` line only after capability verification; otherwise leave that role pending.
- **Selection.** For current Claude work, `<selected-state>/dispatch-selection.json` holds the approved model and effort of each isSWF role agent, one entry per agent under its host (`claude` or `pi`). `isswf dispatch` and the dispatch guard read it; each call carries exactly that `model` and `effort`, or an `Override: model=<m> effort=<e>` line in its prompt. A missing or different value is refused before acpx starts. The setup record reports approval/application status, not another editable model table; `models.json` belongs only to legacy attempts reconciled with their original pinned runtime. Never fabricate per-role effort support, silently substitute a model, or fall back to another host.
- **Limits.** Do not invent YAML or settings fields, change user-global defaults, or label an approved preference as applied configuration. Observe actual model metadata when available; label unknown effort or identity unknown.

## Verify the dispatch tool is available

During setup, and before the first delegation in a session, verify that `<factory-root>/tools/isswf-dispatch.mjs` exists, that the pinned acpx installation described in [installation](../../docs/installation.md) is available, and that the plugin's role definitions and Git evidence server are present. Missing capability leaves native-delegation readiness partial; do not dispatch a generic agent in place of an isSWF role.

## Parallel-writer capability disclosure

During explicit Claude Code setup, inspect the installed host/version and supported native interface for binding each worker to its approved prepared external checkout. Record evidence in the existing selected-state `project-setup.md`; do not infer binding from `isswf.worktreeRoot`, a profile's isolation setting, or host-managed worktrees. Do not make a model call, install or configure hooks, or widen the approved root for this check.

- **Worktree policy.** When a writer's selected policy requires a prepared worktree, block dispatch until authorized binding to that checkout is verified, including when the writer would be sequential. Never use automatic worktree isolation when it cannot select the approved root, or claim that instructions and post-hoc verification enforce checkout binding.
- **Shared-sequential policy.** Shared-sequential writers may use the assigned feature-branch checkout only when that mode is explicitly selected, with one writer at a time.
- **Preserve.** Preserve the approved external-root choice and current binding. A future version-specific or hook-based mechanism requires its own evidence and authorization; this check does not install or configure one.

## Required child context

The context the coordinator supplies before each dispatch, and the child's first output, are in [Claude Code child context](claude-code-child.md#required-child-context). An inline small-task handoff supplements, but does not replace, its minimal canonical plan and curated brief. Children read that file instead of this guide.

## Selected writing-workspace policy

Reuse the project's settled setup policy, separate worktree or explicitly selected shared-sequential, as [project worktree locations](../roles/references/worktrees.md) defines, including verifying cwd, branch, baseline/HEAD and exclusive ownership before edits. A configured `isswf.worktreeRoot` identifies a location, not policy acceptance or binding. The Claude-specific step: for separate-worktree mode, verify that this Claude version and supported mechanism bind the worker to the approved checkout; if unavailable or unverified, block the writer without falling back to the primary checkout, another root, host or dispatcher. A worker task passes the approved worktree as `checkout:` and the job branch as `branch:` in its task file; the guard and branch checks refuse a mismatched or unsafe assignment.

## Writer permission preflight and refusals

The preflight before each writer and the handling of a denial are in [Claude Code child context](claude-code-child.md#writer-permission-preflight-and-refusals).

## Delegating with isswf dispatch

Run from the trusted factory root, in the coordinator's shell:

```sh
node <factory-root>/tools/isswf-dispatch.mjs --project /absolute/checkout --agent claude --role isswf-worker --task-file /absolute/task.md --record-dir /absolute/record-dir --acpx /absolute/pinned/node_modules/acpx/dist/cli.js [--timeout-ms N]
```

- **Role and selection.** `--role` is `isswf-worker`, `isswf-reviewer`, `isswf-researcher` or `isswf-planner`; `--agent` is `claude` or `pi`. The model and effort come from the role's entry under that agent in `<selected-state>/dispatch-selection.json`. A `routes` object in an existing selection file is read without error and ignored with a note; its obsolete `pi-launch` values have no effect.
- **Task file.** The absolute UTF-8 task file is at most 16 KiB and carries the job brief path, the full 40-hex checkpoint SHA after the word `checkpoint`, and the full base SHA after the word `base`. A worker task also carries `checkout: <absolute path>` and `branch: <name>` matching the assigned worktree. A reviewer task carries the lines printed by `node <factory-root>/tools/isswf-review-prepare.mjs prepare --project <checkout> --initiative <I> --job <J> --brief <path> --checkpoint <sha> --candidate <sha> --host claude`, including `handoff`, `handoff-sha256` and `candidate`; a code-only review uses `isswf-handoff code-only`. A researcher or planner may name a committed retrospective record instead of a job brief.
- **Guard conditions.** Before acpx starts, `isswf dispatch` validates the same brief, plan, checkpoint, base, selection and handoff conditions described in dispatch guard (`docs/en/operations.md`, "Dispatch guard"). A refusal prints one JSON object with a named code and detail, starts no acpx process and writes no record directory. Passing the guard is not an authorization.
- **Output.** `--record-dir` must be a new absolute directory. The dispatcher writes `stream.ndjson`, `stderr.log` and `result.json` there and prints the result JSON to standard output: `status` (`finished`, `failed` or `timeout`), `dispatchId`, `sessionId`, `model`, `effort`, `acpxVersion`, `adapter`, `usage`, `finalText`, `argv` and any advisory `note`. Record the run with `- Run: dispatch id=<dispatchId> dir=<recordDir>`, or pass the saved result file to `isswf-record-new --launch-result <file>`. Exit code is 0 only for `finished`.
- **Read-only and evidence.** Read-only roles receive the per-agent boundary in `tools/isswf-dispatch-core.mjs`: Claude uses `mode=default` with acpx's deny policy (a reviewer's permission policy approves its three bound evidence tools and the Read of the handoff files the envelope names), Pi uses a launch-scoped settings directory. Reviewers receive the bound Git evidence route: Claude gets an acpx `--mcp-config` server, Pi gets the bindings in `PI_SUBAGENT_EXTENSION_BINDINGS` and the evidence extension. The binding decision runs before acpx starts: a review whose patch is over the bound diff limit (192,000 bytes) or that names more than 64 content paths is still dispatched, but unbound — no evidence route is attached and the reviewer reads the handoff files instead of the bound evidence tools: the envelope and its diff, which the dispatch guard verified by their digests up to the handoff's 4 MiB limit, plus the review-guide copy, review-checks, delta diff and remerge diffs the verified envelope names. The launch approves the reviewer's Read of exactly those files — a handoff permission policy and one Read allowlist rule per verified handoff file — and, through one more allowlist rule, of the factory root's `.agents/` directory (the role profile, host guide, skills and their references), which a project outside the factory root does not hold; every other request stays denied, and no rule covers the factory root itself, `.factory/`, `tools/` or the root's parent. Each rule is written in the form the platform's Claude Code honors (on Windows the lower-case drive form `//c/Users/...`), and a path with whitespace other than spaces, a comma, a parenthesis or a glob character refuses the launch with `read-rule-path-refused` rather than widen or split a rule, as does a backslash on Linux or macOS (Windows reads backslashes as separators) and a network (UNC) path on Windows; the refusal comes before any record directory exists. The result JSON then carries `evidence: "unbound-handoff"` and a `note` naming the `diff-output-limit` or `content-paths-out-of-range` detail, and a review within the limits keeps its bound route. On Claude, a review within the limits keeps its bound evidence tools and its launch approves the same handoff-file Reads — the same permission-policy entries plus one Read allowlist rule per verified handoff file and the one `.agents/` rule — and notes those approved reads, and the `.agents/` directory, in its result. Inherited binding variables are stripped from other roles.
- **Retired routes.** The Claude hook refuses an `Agent`-tool call to an isSWF role, the shell guard refuses raw `acpx` and the retired launchers, and the Pi guard extensions refuse the same direct shapes. `node .../tools/isswf-dispatch.mjs` itself passes the shell guard. The launchers are removed; the guard extensions are enforcement, not delegation routes.

## Bound identity, committed diff and file content for Claude reviewers

Claude reviewers receive `identity`, `diff` and `content` through the ACP MCP server `isswf_git_evidence` created by `isswf dispatch` in the run's record directory. The server reads `ISSWF_GIT_EVIDENCE_BINDINGS` from its launch environment; a missing or malformed binding fails closed. Identity takes no arguments; diff returns numbered chunks that state the whole patch's byte count and SHA-256 plus each chunk's offset, byte count and SHA-256, with the chunk's UTF-8 text beside the metadata when the bytes decode and base64 only when they do not; content returns only allowlisted committed paths. `MAX_MCP_OUTPUT_TOKENS=100000` is required for large output, and the server refuses results over 98,304 bytes or over 50,000 rendered characters — the host saves a longer text result to a session file no bound reviewer can Read — rather than truncating them. The binding belongs to one dispatched reviewer process, never to an Agent-tool child. The shared [bound review evidence](bound-review-evidence.md) reference holds the binding namespaces, repository topology, verifier, operational boundary and candidate-bound checks. A review over the binding limits is dispatched unbound: the launch notes `diff-output-limit` or `content-paths-out-of-range`, approves the reviewer's Read of exactly the handoff files (a handoff permission policy and one Read allowlist rule per verified handoff file, plus the factory root's `.agents/` directory), and the reviewer reads those files — the envelope, its diff, the review-guide copy, review-checks, delta diff and remerge diffs — generated by `tools/isswf-handoff.mjs review` (skill isswf-handoff), up to the handoff's 4 MiB limit, under the reviewer role's [exact-diff rule](../roles/reviewer.md#required-input). A review within the limits keeps its bound evidence tools, and its launch approves the same handoff-file Reads and the same `.agents/` directory, so `--since` is valid on either launch shape.

## Continue a unit in a fresh coordinator context

Apply the shared [unit handoff rule](../roles/references/feature-delivery.md#close-each-functional-unit-with-a-compact-handoff) with Claude Code's supported mechanisms: the operator starts a fresh interactive `claude` session in the assigned checkout and gives it the handoff, or runs `/compact` with instructions to retain the handoff. After a compaction the plugin reminds the coordinator to reload its skill and the methodology the next step requires; the "Compaction" section of the operations guide describes what it keeps and its limits. A new session has no reminder, so reload the coordinator skill there. In either case, reconcile the records before acting: a compaction summary does not replace them.

### Headless coordinator launch

A parent coordinator may launch the next unit as a headless `claude -p` coordinator only when the operator explicitly authorizes that launch, its edit surface and its delivery scope. The child cannot answer prompts, so pass the handoff, the trusted request and its limits in the prompt, and require the final report to state any decision or consent it could not obtain. Verified launch form:

```sh
claude -p --permission-mode acceptEdits --settings '{"permissions":{"allow":["Edit(./<path>/**)"]}}' --allowedTools "Bash Read Edit Write Grep Glob Skill" --output-format stream-json --verbose "<handoff prompt>"
```

- `acceptEdits` alone still prompts for files the host treats as sensitive (observed for `.agents/**` and `tests/**`), and a headless session cannot approve them. The observed cause was `--plugin-dir` pointing at the checkout being edited: files of a loaded plugin are protected. Load the plugin from a different trusted checkout than the one the child edits; then `acceptEdits` plus scoped `Edit(...)` rules edit those paths without prompts.
- Only `Edit(path)` rules are matched by file permission checks, and they cover all file-editing tools; `Write(path)` rules are ignored.
- Keep the allow list limited to the delegated edit surface; one `Edit(./<path>/**)` entry per authorized directory, never the whole checkout.
- `--output-format stream-json --verbose` lets the operator follow the run live; the stream is also the child-call trace described under [Required child context](#required-child-context).

These flags are per-process arguments, not a host configuration change. Do not use permission bypass modes.

For a trusted parent/operator correction to a running delegated coordinator, follow the shared [trusted correction inbox](../roles/references/feature-delivery.md#trusted-corrections-and-portable-checkpoint-inbox): the parent addresses only the exact coordinator agent ID, and the delegated-coordinator route itself was not observed on Windows. The worker and reviewer handbacks remain record-based, not message-based.

## Existing legacy runtime assignments

The legacy executor is no longer shipped. An existing legacy assignment keeps its original launcher, runtime pin, release identity and checkpointed inputs, and is reconciled with that retained runtime before the project migrates under `docs/installation.md`. Read its contracts from that retained runtime. Do not remove claims, change stores, overwrite inputs or relabel an old failure to enter the new path. Host-native adoption does not migrate an installed project's state or complete historical acceptance.
