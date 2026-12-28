# Inspect work without starting agents

[Home](https://github.com/iseoane/isSWF/blob/main/README.md) · [Documentation](https://github.com/iseoane/isSWF/blob/main/docs/en/index.md) · [Español de España](https://github.com/iseoane/isSWF/blob/main/docs/es/operations.md)

Use the coordinator to understand the next step. The commands below inspect recorded work; they do not call a model. Replace example paths and initiative IDs with existing values. They do not initialise a repository or create a plan.

## Where each reference is

This page holds what you do day by day. The detail of each tool is on a page of its own; open the one that matches what you need.

| Page | Read it for |
| --- | --- |
| [Guards](guards.md) | a command, dispatch, commit or write was refused |
| [Dispatching roles](dispatch.md) | delegating a role, waiting for it or running several workers |
| [Review](review.md) | preparing a review, visual captures, review misses or delegated acceptance |
| [Verification and CI](verification.md) | running checks, reading CI or waiting for a run |
| [Integration](integration.md) | the integration gate, the flow of a job or merging it |
| [Records](records.md) | writing or fixing a record |
| [Status and usage](status-and-usage.md) | a snapshot of the work, or token and cost figures |
| [Projects](projects.md) | several projects, installed versions or handing over a task |
| [Session reminders and index refresh](session-reminders.md) | compaction, the status line warnings or a stale index |

## Normal host-native work

New ordinary tasks delegate shared isSWF roles through `isswf dispatch` (`node <factory-root>/tools/isswf-dispatch.mjs`) on Pi or Claude Code. Every worker, reviewer, researcher and planner goes through that single route; the host hooks and extensions refuse direct `Agent`-tool or `subagent` dispatch to an isSWF role, raw `acpx` shell calls and the retired launchers. See [host support](../host-portability.md) for configuration and boundaries and [dispatching roles](dispatch.md#dispatching-roles-with-isswf-dispatch) for the command. Configure model and effort in `<state directory>/dispatch-selection.json`, as fixed models or as an [automatic choice](guards.md#dispatch-guard) by the size and kind of each job, not in the legacy executor's route file. A missing pinned acpx installation requires an installation decision, not a new supervisor.

The coordinator supplies scope, working directory, budget and checks, then verifies the actual change. For long work, run `isswf dispatch` in the background where the shell supports it; the coordinator reports the real `dispatchId` and record directory from its JSON result and consumes that result before dependent actions. Long CI uses a verified completion event or one bounded deferred check, never a repeating watch, polling loop or model polling. Stale or duplicate results require reconciliation, not repeated actions. No compiled factory executable, external grant file or capacity store is required for this path; `isswf dispatch` uses the pinned acpx installation. Windows and Linux are both targets; report actual host/platform evidence separately. Do not reinterpret existing interrupted runtime jobs as new tasks to bypass claims. The inspection commands below remain available for recorded legacy work.

## The flow of an initiative

1. Tell the coordinator what you want. It writes the plan and a brief for each job, and commits them ([records](records.md)).
2. The coordinator dispatches a worker for each job ([dispatching roles](dispatch.md)).
3. The checks of the project run on the job's commit ([verification](verification.md)).
4. The job's flow decides whether an independent review is needed ([job flow](integration.md#job-flow), [review](review.md)).
5. By default each accepted job is merged into `initiative/<ID>`, and the initiative opens one pull request ([job integration](integration.md#job-integration)). Starting an initiative covers merging its work into the base branch on green CI; starting one job or one feature does not.

When that pull request opens, and again when the initiative closes, the coordinator tells you in a few lines what to look at yourself: what is hardest to undo, how it was checked, what was not checked and what was decided without you. The same lines open the pull request description. The merge does not wait for your answer when your start already covers it, so say at the start if you want to approve it yourself.

To see where the work stands at any point, use the commands of [From a source checkout](#from-a-source-checkout) or the [initiative snapshot](status-and-usage.md#initiative-snapshot).

## From a source checkout

Run from the isSWF repository root:

```bash
node tools/isswf-status.mjs --project /absolute/project --initiative I0001
node tools/isswf-snapshot.mjs --project /absolute/project
```

The first command reads an initiative's plan and supporting records. It exits 1, with the same JSON, when the plan is invalid or changes while it is read (`reason: invalid-or-changing-plan`, with `planError` when the parser says where); every other result, including `unreadable-or-unsafe-plan`, exits 0, because that result can come from the environment (for example a project that is not a Git root) rather than from the plan. The second prints a JSON snapshot of every open initiative; see [initiative snapshot](status-and-usage.md#initiative-snapshot).

Add `--next` to `isswf-status` to print only the job to start next: the first pending job whose dependencies are all `completed` (`eligible`), or the reason none is (`awaiting-human`, `in-flight`, `blocked`, `waiting-on-dependencies` or `none`) with the jobs involved. It reads reported plan state only and grants no execution. Both forms also print `retrospectivePending`: the initiatives of the same state directory whose jobs are all `completed` and whose plan `## Decisions` holds none of the three retrospective lines of the coordinator's closing reference (`Operator <date>: retrospective skipped at close.`, `Operator <date>: retrospective accepted.` or `Coordinator <date>: retrospective skipped at close (no answer).`). The initiatives pane lists them under the inactive initiatives with "retrospective line missing", the [Pi view](installation.md#initiatives-in-pi) after the initiatives, and the director pane under its project. The optional `<state>/retrospective.json`, `{ "schemaVersion": 1, "from": <n> }`, sets the first initiative number the rule applies to; without it, or when it does not have that shape, every closed initiative counts. [Setup](../../.agents/skills/isswf-setup/SKILL.md) asks the operator for that number when the project holds closed initiatives and no file, and writes the file only from the answer. Both forms also print `retrospectiveCutoff`: the file's `from` value, or `null` when it sets none. With three or more initiatives in `retrospectivePending` and no cutoff, the panes end the summary with a hint naming the file (`· set "from" in .factory/retrospective.json`). This repository sets `103`: earlier initiatives closed before the coordinator recorded that answer.

Without `--initiative` (`node tools/isswf-status.mjs --project /absolute/project`), `isswf-status` lists the open proposals of every initiative: the `## Proposals` items that record no decision in the forms the [close gate](guards.md#plan-commit-guard) accepts. The JSON has `status` (`observed`; `absent` without an `initiatives/` directory; `unknown` with `reason: unreadable-or-unsafe-state`), `initiatives` (in numeric order, only those with an open item, each with `initiative`, `path` and `proposals` as `{ line, text }`, where `line` is the item's first line in the plan) and `unreadable` (the initiatives whose plan cannot be read safely). It exits 0 in every case. Item text is plan text copied as written. `--next` still needs `--initiative`.

## From a prepared installation

`RELEASE` below means the absolute directory of an already prepared, trusted package, such as the folder of an [unpacked release](installation.md#download-a-release). It is not a download address.

Use `bin/isswf.exe` on Windows. For a retained legacy Node release, follow that release's installation guide and Node prerequisite. These commands do not establish native mutation or isolation support outside Linux.

```bash
RELEASE/bin/isswf inspect --project /absolute/project
RELEASE/bin/isswf locate --project /absolute/project
RELEASE/bin/isswf exec --project /absolute/project -- isswf-status --initiative I0001
```

`inspect` shows installation and migration information without changing the project or store. Its `blockers` list includes open legacy attempts, each with the original pin to reconcile them under before migrating. `locate` verifies and locates the selected retained runtime. `exec` uses that project's pinned runtime, not automatically the newest globally installed package. Missing or damaged retained code blocks the operation.

## When a guard refuses

Read the refusal: it says what was refused and why. Then read the guard's section, and resolve the condition it names instead of rewording the command to get past it. A guard is a process rule, not a sandbox.

- [Dispatch](guards.md#dispatch-guard): a role delegation did not start.
- [Shell command](guards.md#shell-command-guard): a command was refused, for example a package download or a waiting loop.
- [Branch](guards.md#branch-guard) and [record location](guards.md#record-location-guard): a worker committed or wrote outside its checkout.
- [Plan commit](guards.md#plan-commit-guard): a commit of the plan, a brief or a closing record.
- [Records push](guards.md#records-push-guard): a push to the base branch.
- [Codegraph](guards.md#codegraph-guard): a query against an index that cannot answer it.
- [Verification commit](verification.md#verification-commit-guard): a commit that leaves the verification manifest out of date.
- [Integration gate](integration.md#integration-gate): a merge, push or pull request without a stamp.

## Understand the result

`awaiting-human` means a specific decision is needed, whether during definition, setup, acceptance or PR integration. The record should name the question and what answer allows work to resume; a definition question does not need a delivery first. `blocked` describes a technical condition needing resolution, not automatically a request for your approval. Earlier recorded notes do not apply either decision; the coordinator reconciles your actual instruction.

A plan status describes recorded work, not a heartbeat or a fresh GitHub query. Missing or inconsistent evidence remains unknown. A completed worker does not prove independent review, operator acceptance, publication, or merge.

Before retrying interrupted work, inspect the actual process identity and partial files. Do not free claims, change stores, or invent a new job ID to bypass an unresolved writer. Execution callers require their own exact inputs, model and budget checks, and current permission. The status command and this guide grant none of them.

For installation and recovery, read [installation](installation.md). Durable records are described in the English [durable records](../durable-work.md) contract. The legacy executor is no longer shipped: an existing legacy attempt is reconciled with its original pinned runtime before the project migrates, and that runtime keeps its own contracts. These are implementation contracts, not a getting-started checklist or permission to reproduce old runs.
