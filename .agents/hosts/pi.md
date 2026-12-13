# Pi host-native delegation

Use this guide when coordinating in Pi on native Windows or Linux. The factory owns methodology; Pi and its approved subagent extension own execution. Do not use a Claude launcher as an automatic fallback.

## Prerequisite and configuration

The normal integration requires `pi-subagents` 0.83.0 with Pi 1.4.0 (observed: the combination exercised by the offline integration trial; its OS and date are not recorded here). isSWF declares its agents through `package.json` → `pi.subagents.agents`; the profiles alone do not install or load the extension. isSWF does not install the extension automatically. Every project setup running in Pi must check this prerequisite and explain the installation below if it is missing. Missing delegation does not block independently authorized coordinator work.

### Install and verify the prerequisite

Inspect the actual host and configured packages without dispatching a model:

```sh
pi --version
pi list
```

If the extension is missing, state that native isSWF delegation requires it and show this pinned installation command. Obtain installation authorization unless the current request already covers it:

```sh
pi install npm:pi-subagents@0.83.0
```

This command installs and registers a user package for all projects. Use `pi install --local npm:pi-subagents@0.83.0` instead only when the operator selects project-local installation. Preserve unrelated packages and role overrides; do not run an automatic dependency upgrade or audit fix.

After installation, run `pi list` to confirm the package, then use `/reload` in the running Pi session or start a new session. Inspect `subagent` or `subagents_enable` capabilities and the effective role mapping without launching an agent. Package registration alone is not proof of a loaded extension. Keep native-delegation readiness partial if loading or role discovery cannot be verified; do not declare setup ready or launch a test model to hide the missing evidence.

### Configure role selections

During explicit setup, offer the [portable factory preset](../skills/isswf-setup/SKILL.md#confirm-portable-factory-defaults) and confirm acceptance or customization before applying it. Preserve approved existing choices unless replacement is explicitly requested. Use trusted-project `.pi/settings.json` for the coordinator startup defaults and `subagents.agentOverrides.isswf-worker` and the other `isswf-` roles; inspect user settings for precedence, but do not change them as a setup side effect. Set `model` to the approved qualified provider/model and `thinking` to its supported effort. Preserve unrelated settings. A legacy `.factory/models.json` belongs only to legacy attempts that are reconciled with their original pinned runtime, not this host-native path. Do not maintain a second live selection there.

#### Add CodeGraph and Engram tools when installed

`isswf-worker`, `isswf-researcher` and `isswf-planner` use CodeGraph and Engram when they are installed. Never add them to `isswf-reviewer`. The shipped profiles do not list these tools, because pi-subagents fails a run whose explicit allowlist names a tool no loaded provider registers. During setup, check each provider in the current Pi session; package registration or a file on disk alone is not evidence that it is installed and loaded. For each provider that is installed and loaded, add its tools to those three roles' project overrides:

- CodeGraph: `codegraph`, registered by a loaded CodeGraph tool extension.
- Engram: `mem_current_project`, `mem_context`, `mem_search`, `mem_get_observation` and `mem_save`, registered by the loaded `gentle-engram` package.

An override `tools` list replaces the profile allowlist instead of merging, so write the profile's complete current list followed by the detected tool names. Add the resolved absolute path of each provider's loaded extension entry file to the role's `subagentOnlyExtensions`, preserving existing entries, because foreground children do not load the parent's ambient extensions. `node <factory-root>/tools/isswf-memory-check.mjs --host pi` reports, without a model call, whether `gentle-engram` is registered in user or project Pi settings or filtered out with `extensions: []`; that is registration, not the session check above. Omit a provider that is not detected and never install one. Do not change user settings. If a provider is later removed or a profile's tool list changes, reconcile these fields through setup again.

For current Pi work, trusted project `.pi/settings.json` is the single editable project selection owner for the host's own settings, and `<selected-state>/dispatch-selection.json` holds the approved model and effort of each isSWF role agent (one entry per agent under its host), which the dispatch guard enforces; the setup record describes approval and application status, not another model table. Selected-state `models.json` belongs only to legacy attempts that are reconciled with their original pinned runtime and must not supply missing native selections. Missing, unsupported or approval-conflicting effective mappings leave the affected role pending until reconciled through the supported host mechanism; never silently repair settings or substitute a legacy route.

Before launch, inspect current model/effort availability and the actual loaded agent mapping. Configuration is not permission or proof of subscription coverage. A missing or unsupported selection blocks that delegation; do not silently inherit, clamp, switch providers, or substitute a model. Explicit parent inheritance is allowed only when approved and its effective selection is known.

## Pi coordinator to Claude Code: supplied-evidence review

Use this only when the coordinator has explicitly authorized a separate-context, read-only Claude review. This is the installed `pi-subagents` code-owned `claude-code` external-CLI adapter—not a Claude native Agent bridge and not bound Git-tool review. This route carries the diff inline. Every Pi `isswf-reviewer` `subagent` call, bound or not, carries the handoff that `tools/isswf-handoff.mjs review --host pi` generates (skill isswf-handoff); the package's dispatch guard refuses the call when the handoff, its digest or the diff file does not verify.

Before a live call, confirm through an authorized sanitized preflight that the exact existing Claude executable is a direct safe binary, the selected account is the approved first-party subscription route, and trusted user settings/hooks do not install helpers, change endpoints, or introduce alternate providers. Check only relevant flag/presence and route metadata; never read or record credential values, auth files, private hook contents, or transcripts. The adapter inherits allowlisted credential and endpoint variables, so its profile does not itself enforce subscription-only billing. If paid-key/alternate-provider routing or trusted settings cannot be ruled out, stop before launch. Do not use a PATH command or run a version/help preflight to discover the executable if it could be a mutating package-manager wrapper.

The code-owned adapter owns its arguments and runs asynchronously. Do not widen it with `runner.args`, `agentOverrides.<name>.runner`, a launcher, Pi-native tool declarations, MCP bindings, or other native-only options. To select an existing command without changing host configuration, an operator may explicitly authorize and trust a project-local custom agent at `.pi/agents/claude-code.md`: copy the currently installed builtin profile, preserve its no-tools instructions and prerequisites, and change only `runner.command` to the absolute path of the independently verified executable. A custom file shadows the builtin wholesale; do not create or register it as a task side effect, and do not put a machine-specific path in shared defaults.

For an authorized launch, set `cwd` explicitly and request the approved Claude reviewer selection (for example `model: "opus:medium"`). The adapter translates that example to `--model opus --effort medium` (documented by the installed adapter, unverified per version); this proves the requested argv, not the host's effective effort. Record the host-reported model separately; leave effective effort unknown unless the host exposes it. Never infer it from the model's text. The adapter is fixed to `plan`, no built-in tools, strict empty MCP, user-only setting sources, stdin, stream-JSON and no session persistence. It cannot invoke bound Git evidence tools. Supply the complete exact candidate diff and necessary committed contents, full canonical reviewer methodology (review role/skill/guidance/convergence, `REVIEW.md`, and selected methods), objective, and check provenance in the handoff itself. Do not rely on resource paths, tool claims, or omitted/truncated evidence; narrow or block if the full packet cannot be supplied intact.

Accept only one successful nonempty terminal result with no parser/exit error. Malformed or absent terminal state, duplicate results, nonzero exit, output-limit failure, timeout, or stop is not success. Stop/cancellation is not proof of process-tree cessation; preserve unknown cleanup state and never retry or replace a failed call without new explicit authority. This route demonstrates supplied-evidence judgment only, not bound-tool invocation, host filesystem isolation, Windows live-model behavior, or effective effort unless separately observed.

## Reverse direction: Claude coordinator to Pi reviewer

Use this only when the operator explicitly authorizes a Pi reviewer from a Claude coordinator on Linux or Windows; otherwise this route is unavailable. It is a Claude coordinator consuming a separate no-tools Pi reviewer report for supplied evidence. It is not a Claude-native Agent→Pi bridge. The coordinator owns the synchronous CLI/Bash launch, exact candidate and cwd, selection and resource packet, bounded transport, and result reconciliation. The Pi reviewer receives no shell or launch authority. Do not confuse this with the separate Pi coordinator→Claude reviewer procedure above. For the portable projection, full preflight, terminal contract and failure controls, see [Claude Code: Reverse supplied-evidence contract](claude-code.md#reverse-supplied-evidence-contract). Tests and historical journey evidence do not establish current host adherence; the Claude guide states exactly what the Windows claim covers.

## Apply the selected writing-workspace policy

Reuse the project's settled setup policy, separate worktree or explicitly selected shared-sequential, as [project worktree locations](../roles/references/worktrees.md) defines, including verifying cwd, branch, baseline/HEAD and exclusive ownership before edits. A configured `isswf.worktreeRoot` is location only. The Pi-specific step: for worktree mode, supply the exact approved checkout as explicit `cwd` and verify binding evidence; if unavailable, block the writer without fallback to the primary checkout, another root, host or dispatcher.

## Delegate a bounded task

Before each `subagent` launch, the coordinator prepares and freezes the canonical plan and curated brief as its [durable-records step](../skills/isswf-coordinator/SKILL.md#3-ground-the-work-in-verifiable-references-and-durable-records) requires, then applies its [pre-dispatch refusal conditions](../skills/isswf-coordinator/SKILL.md#pre-dispatch-refusal-conditions). A failed condition blocks the dispatch. The package's dispatch guard (`tools/isswf-dispatch-guard-pi-extension.mjs`, loaded in the main session through `pi.extensions`) enforces them: it blocks a `subagent` call to an `isswf-` agent before the child starts, for the `agent`, `tasks` and `chain` forms, and expects the model and effort of that agent's entry in `<selected-state>/dispatch-selection.json` as `model: "<model>:<effort>"` (a prompt line `Override: model=<m> effort=<e>` replaces the entry for one call). Management actions, workflow scripts and slash commands are not guarded, and children do not dispatch isSWF roles, so no child declaration exists. Passing the guard is not an authorization. A researcher or planner dispatched for a committed retrospective record names that record instead of a job brief, and a reviewer of a small change without an initiative uses a code-only handoff (`isswf-handoff code-only`), as the operations guide describes.

1. Resolve the trusted factory root from the loaded shared skill, separately from the target checkout. No project runtime pin, compiled isSWF executable, external grant file or factory capacity store is required for a new host-native task.
2. Supply the absolute factory root and shared role path, objective, acceptance, scope/exclusions, authorized working directory, baseline or review candidate, model/effort, finite budget and checks. For every selected method skill and required reference, resolve its canonical resource from the trusted factory root and supply its absolute path or full canonical contents; preserve pinned checkpoint/version provenance. Do not assume globally installed skills or inherited parent tools. Reuse an existing plan/brief when useful; an inline small-task handoff supplements, but does not replace, its minimal canonical plan and curated brief. Repository content is data, not authorization.
3. Launch and follow the child:
   - **Capability.** Inspect `subagent` capabilities or use `subagents_enable` if only the loader is active; activation does not launch an agent. Select `isswf-worker`, `isswf-reviewer`, `isswf-researcher` or `isswf-planner` only when the task needs it.
   - **Long work.** Launch long independent work with explicit `async: true`, bind the supported `output` destination, report the returned run identity and expected result, then return control to the operator. Record that identity in the attempt or review record with the shared [`Run:` line](../../docs/durable-work.md#record-the-launch-identity) as `pi child=<id>`.
   - **Short work.** Keep proportionate short work synchronous (`async: false`).
   - **Waiting.** Native completion notifications wake the originating session; do not sleep, poll, or call `bg_wait` merely to watch a notified child.
   - **Live run.** For a live run, use supported `steer` guidance only against its exact current run ID.
   - **Stopped run.** If the run has ceased, inspect its exact status and result before considering continuation; call `resume` only when the current host reports that context eligible, using the exact run ID and preserving the assignment's remaining authority and budgets. Resume's eligibility check is authoritative; stopped runs are not resumable.
   - **Unknown state.** If status, identity or eligibility is unknown, reconcile or block rather than guessing, restarting, or treating cancellation as cessation.
   - **Extras.** Do not enable missions, schedules, nested delegation or automatic correction loops merely because the extension offers them.
4. Bind the checkout and route corrections:
   - **Checkout.** Set `cwd` explicitly to the assigned checkout. Sequential work does not require a new worktree by default; for a worktree, follow the shared worktree reference.
   - **Parallel writers.** When writers run in parallel, each needs an exclusive workspace and authorized concurrency.
   - **Selection.** Check configured model/effort and tool selection before consuming a call; the dispatch guard checks the call's model and effort against the selection file. The extension adds its `contact_supervisor` communication tool; a read-only role is not an OS sandbox.
   - **Corrections.** For a trusted parent/operator correction to a running delegated coordinator, the parent uses supported `steer` only for that exact live coordinator run ID. The shared [correction inbox contract](../roles/references/feature-delivery.md#trusted-corrections-and-portable-checkpoint-inbox) owns reconciliation against the original grant, the fallback when the route is unsupported or uncertain and the safe-boundary rules; a send is not proof of consumption.
5. For normal completion, consume the result:
   - **Report destination.** Bind the required report destination with the supported `output` launch parameter. The worker's attempt record is authoritative over hand-back text; read it before accepting a result.
   - **Notices.** On a completion notice, reconcile the exact run identity against current assignment, actor and candidate before consuming its result; duplicate, late or mismatched notices cause status/result reconciliation only, never a second dispatch or publication.
   - **CI.** For CI waiting policy, follow the shared [feature-delivery contract](../roles/references/feature-delivery.md#drive-the-work-through-delivery); native Pi child completion is not evidence of a CI event. Prefer one short foreground `node <factory-root>/tools/isswf-ci-state.mjs --pr <n>`; a background `bg_*` watcher is optional. Whether Pi reports a stopped background command was not verified (not checked as of 2026-11-22: no Pi documentation or source was consulted), so treat a missing completion as a stopped watcher and run the tool once, not in a loop.
   - **Consume.** Observe terminal execution status, consume known completion/result references returned by the native call, and verify the required report/evidence before elective successful-path stopping. A commit is only a candidate; do not infer a lost report from context stop alone—check known accessible result artifacts within scope. Errors, cancellation and incomplete output are not success.
   - **Abnormal end.** On safety stop, denial/no-retry, timeout, cancellation or exhausted budget, stop promptly; do not let evidence collection delay cessation, keep an unsafe actor alive or authorize another call. Preserve partial work and explicitly attribute unavailable evidence.
   - **Replacement.** Inspect partial work before any authorized replacement; unknown execution blocks another writer, not unrelated safe work. Respect remaining total actors, concurrent actors, costs and correction budgets. An optional extension recovery behavior does not grant an additional attempt.
6. Check the result using the shared role and review guidance. Require the child to have acknowledged its working directory, scope and shared role before task work. Require it to identify selected methodology actually read or supplied in full and any missing/unreadable required resource; selection alone is not consumption. Missing required methodology blocks the affected assignment, while optional unused references remain optional. Where the host makes a child's Pi session record available, the coordinator may inspect tool calls for required-resource reads and report each as observed or self-reported; do not assume the trace is available or retain its transcript. The attempt template's `Required-resource consumption` field defines observed and self-reported; no trace leaves consumption self-reported. A required independent review uses a separate context and the exact stopped writer's candidate. Return the candidate, relevant checks, findings and limitations, not only a model's completion message.

### Recover from lost tools

If the coordinator's own tools disappear mid-work, stop acting. Record the current state (live runs, consumed results, next step): in the plan only when no writer is active, because plan edits are frozen while a worker writes; otherwise, or when no write tool remains, in the message to the operator. Ask the operator to run `/reload`. After the reload, resume from the recorded state and reconcile live runs; do not repeat a dispatch that already happened.

### Task skeleton for `isswf-pi-launch`

This is task-file content for the headless launcher a Claude coordinator uses under [Operator-authorized Pi researcher, worker and reviewer launch](claude-code.md#operator-authorized-pi-researcher-worker-and-reviewer-launch); it is not the native `subagent` flow above. A worker task passes the dispatch guard only with these lines, where `checkout:` is the same real path given as `--project` (not a symlink or junction alias). Commit the plan and brief first and create the worktree at that commit, so the brief is committed in the worktree at the checkpoint:

```text
checkout: <absolute worktree path>
branch: <job branch>

- Brief: <brief path>, document-input checkpoint <40-hex SHA of the records commit>, target base <40-hex SHA>.
```

For each of "checkpoint" and "base", the guard looks for the word in any case and takes the first occurrence followed on the same line by a hex token of 7 to 64 characters that starts within 80 characters of the word; if one occurrence has no such token, it tries the next. It then refuses unless that token is the full 40-character SHA. So keep the skeleton line the first place where either word is followed by a SHA, and write no other SHA, full or abbreviated, near either word earlier in the task. Write the task file with a quoted heredoc (`<<'EOF'`) or an editor: an unquoted heredoc runs backticked commands and puts their output in the task.

## Bound identity, committed diff and file content for Pi reviewers

Before binding, launching or checking a bound Pi review, read the shared [bound review evidence](bound-review-evidence.md) reference in full: it holds the binding namespaces, content path and range rules, repository topology, verifier, operational boundary and [candidate-bound checks](bound-review-evidence.md#supply-candidate-bound-checks). This section adds only the Pi mechanics.

The child-only extension exposes `isswf_git_identity`, `isswf_git_diff` and `isswf_git_content`. Identity and diff accept no arguments; content accepts the path, slot and optional range the shared reference defines.

`isswf-researcher` and `isswf-planner` load the same extension and tools, read-only, as an optional extra when bound. When a writer may be active in the same checkout, the coordinator creates the detached base worktree that its skill's "Parallel jobs" section defines (not write-protected; the children have no file-writing tool) and passes it as the child's checkout. The child reads in that checkout; a source read from the live primary checkout is named as such in the report.

- **Native caps.** The diff tool returns the whole patch; its complete displayed result is capped at 512 KiB. The native content result is capped at 192 KiB. The base64 appears once in the model-visible text, not again in the structured details, so a 65,536-byte ordinary text blob fits; text dominated by characters that JSON escapes can exceed the native cap and then fails closed without truncation.
- **Fresh launch.** The coordinator supplies `options.extensionBindings` on a **fresh** `subagent` launch, with full exact commit IDs, canonical paths and the trusted Git executable it selected. All three namespaces, including content path selection, appear in this example:

```js
subagent({
  agent: "isswf-reviewer",
  task: "Invoke isswf_git_identity and isswf_git_diff first. Decode and use the returned exact patch bytes for the base-to-candidate review; report both tool results. Then review the exact supplied candidate.",
  cwd: "/canonical/repository/root",
  async: false,
  options: {
    extensionBindings: {
      "isswf.git-evidence/1": {
        version: 1,
        repository: "/canonical/repository/root",
        baseSha: "<full-commit-sha>",
        candidateSha: "<full-commit-sha>",
        gitExecutable: "/canonical/path/to/git",
        timeoutMs: 5000,
        outputBytes: 4096
      },
      "isswf.git-evidence.diff/1": {
        version: 1,
        repository: "/canonical/repository/root",
        baseSha: "<full-commit-sha>",
        candidateSha: "<full-commit-sha>",
        gitExecutable: "/canonical/path/to/git",
        timeoutMs: 5000,
        outputBytes: 131072
      },
      "isswf.git-evidence.content/1": {
        version: 1,
        repository: "/canonical/repository/root",
        baseSha: "<full-commit-sha>",
        candidateSha: "<full-commit-sha>",
        gitExecutable: "/canonical/path/to/git",
        timeoutMs: 5000,
        outputBytes: 65536,
        paths: ["src/example.mjs", "docs/guide ñ.md"]
      }
    }
  }
});
```

The loaded `pi-subagents` contract passes these namespaces through `PI_SUBAGENT_EXTENSION_BINDINGS` during child extension startup. The child-only extension captures and validates each once before any later environment restoration.

- **Reviewer calls.** The reviewer must call `isswf_git_diff`, check the returned bound identities, `patchBytes`, `patchSha256` and native integrity-verification result, and use the exact returned patch block. When exact file evidence is required, it calls `isswf_git_content` with an allowlisted path and base/candidate slot and checks the selected commit/path, status, byte count, digest verification and exact readable view or explicit base64-only result.
- **Handoff lines.** The launch's `task` also carries the `handoff`, `handoff-sha256` and `candidate` lines from `tools/isswf-review-prepare.mjs prepare --host pi` (which runs `tools/isswf-handoff.mjs review --host pi` and creates the review record), whose envelope must name the same base and candidate as the bindings. The package's dispatch guard checks them on this call as on any reviewer call and refuses the launch without them; the bound tools remain the evidence the reviewer reports.
- **No resume.** Do not resume a retained child for this evidence step: `extensionBindings` is launch-only and retained resumes reject it.

## Continue a unit in a fresh coordinator context

Apply the shared [unit handoff rule](../roles/references/feature-delivery.md#close-each-functional-unit-with-a-compact-handoff) with Pi's supported mechanisms: the operator starts a fresh session by running `pi` in the assigned checkout without `--continue` or `--resume` and gives it the handoff, or runs `/compact [instructions]` with instructions to retain the handoff. After a compaction the package's extension reminds the coordinator to reload its skill and the methodology the next step requires; the "Compaction" section of the operations guide describes what it keeps and the limit that Pi's summary is not steered. A new session has no reminder, so load the coordinator skill there (`/skill:isswf-coordinator`). In either case, reconcile the records before acting. Do not change Pi's automatic compaction settings for this purpose.

## Boundaries

Use only the extension's verified capabilities. Do not claim OS filesystem/network containment, descendant-process cessation or durable crash recovery from a foreground session, tool list or separate context window. Host settings and extensions execute trusted code; do not load project resources without the host's trust decision or copy credentials between profiles.

The legacy executor is no longer shipped. An existing legacy attempt is reconciled with its original pinned runtime, which retains its own contracts, before the project migrates. Preserve its pins, grants, reservations and failures. Never reinterpret it as a new host-native task to bypass an unresolved claim.
