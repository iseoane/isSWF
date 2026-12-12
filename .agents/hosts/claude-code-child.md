# Claude Code child context

The part of the [Claude Code delegation guide](claude-code.md) that every Agent-tool child reads: what the coordinator supplies, what the child returns first, and how a writer handles a permission refusal. The rest of that guide is for the coordinator.

## Required child context

Before each Agent-tool child or bound review (`claude -p`), the coordinator prepares and freezes the canonical plan and curated brief as its [durable-records step](../skills/isswf-coordinator/SKILL.md#3-ground-the-work-in-verifiable-references-and-durable-records) requires, then applies its [pre-dispatch refusal conditions](../skills/isswf-coordinator/SKILL.md#pre-dispatch-refusal-conditions). A failed condition blocks the dispatch. The plugin's dispatch guard (the `tool.call` hook in `hooks/register.tsx`) refuses an `Agent` call to an `isswf:` or `isswf-` agent that fails them and names the condition; it runs whether or not the initiatives pane is on, and passing it is not an authorization. A researcher or planner dispatched for a committed retrospective record names that record instead of a job brief, and a reviewer of a small change without an initiative uses a code-only handoff (`isswf-handoff code-only`), as the operations guide describes. A new host-native task needs no factory release receipt, project runtime pin, external grant file, compiled isSWF executable or capacity store.

Before delegating, provide:

| Context | Required value |
| --- | --- |
| Factory resources | Trusted absolute factory root and shared role path, resolved from the loaded plugin rather than guessed from the target. |
| Selected methodology | Each selected skill and required reference as trusted-root-resolved absolute resource paths or full canonical contents; identify the exact pinned checkpoint/version. Include only what this assignment selects. |
| Task | Objective, acceptance, scope/exclusions, authorized side effects, checks and finite actor/correction budget. |
| Checkout | Explicit absolute working directory and baseline; concurrent writers need exclusive checkouts. For a researcher or planner, when a writer may be active in the same checkout, the coordinator creates the detached base worktree that its skill's "Parallel jobs" section defines (not write-protected; the children have no file-writing tool) and passes it as the child's checkout. `isswf-researcher` and `isswf-planner` also carry the three Git evidence tools, which return the not-bound result in an Agent-tool dispatch and are only an optional extra when bound. |
| Review | Exact candidate/diff and retained untracked contents when applicable, plus relevant checks and their observer. For an Agent-tool reviewer, `tools/isswf-review-prepare.mjs prepare` generates the diff file, its digest and the envelope through `tools/isswf-handoff.mjs review`, creates the review record, and prints the prompt lines, which carry the brief path, `checkpoint`, `base`, `handoff`, `handoff-sha256` and `candidate` (skill isswf-handoff). |
| Host and model | Approved native model/effort or explicit parent inheritance, with observed metadata or a stated limitation. |
| Documents | Exact readable plan/brief paths when assigned; a small task may carry its full brief in the handoff as a supplement to its minimal canonical plan and curated brief. |

The child's first output and its return:

- **Acknowledge.** Before task work, the child acknowledges its working directory, scope and shared role. A missing root, role or task scope blocks the assignment; the child returns the missing input instead of guessing.
- **Report consumption.** The child reports which selected methodology and required references it actually consumed (read or received in full) and names any missing or unreadable required resource; those block the affected assignment. Optional unused references do not block. Do not infer consumption from selection, configuration or tool availability, and do not require private reasoning transcripts.
- **File-only children.** File-only children must receive usable paths or full contents; do not assume a Skill tool or inherited parent capabilities. Do not claim all present or future Claude children lack Skill support.
- **Trace check.** When a child-call trace is available (for a bound review (`claude -p`), its stream-json output), the coordinator may verify required-resource reads and record each as observed or self-reported, as the attempt template's `Required-resource consumption` field defines; without a trace, consumption stays self-reported. Record only the resource/status list, not the transcript, and do not retain secrets or unrelated context.

## Writer permission preflight and refusals

Before dispatching a writer, inspect the assigned workspace and the effective Claude Code permission mode/rules and supported approval route using the host's exposed configuration. Record what was actually inspected and what remains unknown. Filesystem writability, `Write`/`Edit` availability, an allowlist, or an interactive session alone do not establish native approval; a static preflight cannot predict whether a later per-action auto-mode classifier will approve an edit. Do not invent a classifier dry-run or probe API.

If editing is allowed, proceed within the assignment. If Claude reports that an action requires a user prompt, ordinary interactive prompt-supported editing may proceed through that supported approval route; do not silently preapprove it or block all interactive work. A known denial, read-only workspace, or unavailable required approval route blocks the affected writer action until supported resolution. If permission or approval capability cannot be verified, record it as unknown and do not represent it as permission or as a guaranteed denial; proceed only with actions already supported by current authority, and block the affected write where approval is required but unavailable.

On a denial or auto-mode no-verdict (including “gave no verdict”), stop the affected mutation immediately. Preserve the exact diagnostic and any partial work. Respect host-tool and assignment instructions not to retry; do not automatically retry, rewrite through Bash/PowerShell or another tool/actor, alter modes/rules/hooks, or otherwise bypass the refusal. The coordinator records whether evidence indicates a permission denial or technical no-verdict, verifies the actor has stopped, inspects partial changes and remaining budget, and resumes only after supported permission/technical resolution under current explicit authority. Independent already-authorized safe work may continue. Do not claim that OS permissions or Pi behavior predict Claude classifier outcomes, on Linux or Windows.
