# Claude Code host evidence

The dated runs behind the observed statements in the [Claude Code delegation guide](claude-code.md) and the [Claude Code review launch](claude-code-review-launch.md). The guides hold the rules; this record holds the host versions, dates, models and attempt records that support them. A run here is evidence for that version and platform only.

## Worktree binding for background workers

**Observed binding.** Separate-worktree mode is observed for background `isswf:isswf-worker` children: on Claude Code 2.1.330, Windows 11, 2026-11-21, two background workers ran concurrently in coordinator-created worktrees under `isswf.worktreeRoot`, each with the `checkout:` and `branch:` lines in its prompt, and one worker's probe (J004 into J005's worktree), `git -C <other worktree> commit --dry-run`, was refused by the branch guard naming its assigned checkout and branch. The binding covers `git commit` in shell calls, not `Edit` or `Write`. Not observed: foreground children (not bound), live Linux (unit tests only) and Pi.

## Continuation through SendMessage

Observed: Claude Code 2.1.312, Linux, recorded 2026-11-02, with `SendMessage` and the exact agent ID returned by the Agent call, as described in the official [resume documentation](https://code.claude.com/docs/en/sub-agents.md#resume-subagents); it is not proof for other versions or every interruption mode. Observed on Windows 11, Claude Code 2.1.337, recorded 2026-12-06, with `SendMessage` to the exact agent ID (I0075 J002), each `TaskStop`-ped child after its native process exited. The per-state table below lists the agent IDs.

| Child state | Agent ID | Observed result |
| --- | --- | --- |
| Live, running a tool call | `a3c1c6252c9c0337a` | Send returned `queued for delivery … at its next tool round`; the child reported the message in its next result. |
| Completed | `ad074ac4666902651` | Send returned `Resuming agent`; the child answered the message under the same ID. |
| Stopped with `TaskStop` | `a1d6c31ce5d73a7c0` | Send returned `Resuming agent`; the child resumed its interrupted assignment and re-ran its tool calls, not only answered the message. |
| Cancelled by the user | `aa2f15e97dd3e52f0` | Send refused: `success: false`, `was stopped and was not resumed. Treat its work as cancelled`. |

These Windows observations come from one run on one version. The `TaskStop` re-run was seen in the child's transcript view, not in a tool result.

## Reverse supplied-evidence projection

A historical Linux live run proved only an earlier supplied-evidence scope and does not verify this projection. One live reverse run on native Windows 11 (Pi 1.5.2 in Git Bash, 2026-11-14, `openrouter/free` because the approved Codex selection was unavailable to the operator) passed every success condition of the [reverse supplied-evidence contract](claude-code.md#reverse-supplied-evidence-contract) through its portable JSONL projection, with a reduced review packet (two review resources omitted) and after three failed or rejected attempts recorded in I0009/J030 A012. That run shows the transport, projection and terminal checks work with the real producer. It does not judge that model's review quality, and it is not repeated evidence for other models or versions.

## Pi researcher and worker launch

Linux, Pi 1.8.0, 2026-12-05, `nan/deepseek-v4-flash`, in the I0085/J002 attempt record: a CLI prompt after `--` reaches the `input` event of a probe extension loaded with `-e` under `--no-extensions` (a raw `pi` call); the timeout stops the child and leaves no descendant; one researcher run through the launcher completed with the role profile in its system prompt, and only `read`, `grep`, `find` and `ls` were registered with an empty standard error (the git evidence extension then imported `@earendil-works/pi-ai`, which cannot resolve in a checkout without `node_modules`; Pi 1.5.2's `pi-ai` no longer exports `Type` at all, and the first J004 run registered the three tools once the import was gone, so the earlier failure is inferred from the J002 run and the two J004 runs, not read from Pi, which reports no load error). The extension now declares its tool schemas as plain JSON Schema and the launcher imports it like the guards; two researcher runs through the launcher on 2026-12-05 with the same model and version, from a checkout without `node_modules` (I0085/J004 A001), are the "after" runs: the first listed `isswf_git_identity`, `isswf_git_diff` and `isswf_git_content` among the registered tools (host-observed in Pi's system events, not only the model's answer) and the second called `isswf_git_identity`, which returned `Identity evidence unavailable: trusted Pi launch binding is missing`. The launcher passes no binding and removes `PI_SUBAGENT_EXTENSION_BINDINGS` from the child's environment, so the tools always fail closed; the removal is covered by the stub test only, because both runs predate it. Pi waits on an open standard input, so the launcher closes it. Worker guard probes, same date, model and version, through the launcher on a scratch project of two Git checkouts, with a brief that authorized each action so a refusal comes from the guard and not from the model (an earlier run with an empty brief was refused by the model itself and proves nothing): a `git commit` in the assigned checkout on the assigned branch ran (I0085/J003 A001 records these probes, and A002 what of them was retained); a `git commit` in the other checkout was refused with the branch guard's text and left that repository unchanged; an attempt-record write in the assigned checkout succeeded and one in the other checkout was refused with the record guard's text and left no file. Both guard extensions therefore loaded through the launcher's argv. Not observed: Windows, a task read from `@file` reaching `input`, a git evidence tool returning evidence (the launcher passes no binding), the other command guards, and a worker completing a real task.

## Reviewer tool list

Observed: Claude Code 2.1.299, Linux, 2026-11-13, by `tests/claude-reviewer-tools.mjs` loading the plugin with `--plugin-dir`.

## Saved large results

Observed: Claude Code 2.1.312, OS not recorded, recorded 2026-10-31: the host saved a large tool result to a file and showed the reviewer a short preview with its path.
