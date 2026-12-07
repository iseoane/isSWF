# I0076 / J003: interactive window (A) vs question relay (B)

**Return fields.** Findings-only return; no file written. `check-docs` and `git diff --check` were not run: nothing changed and I have no shell.
- Memory and index: Engram searched for project `isswf` with no result. CodeGraph used for `tools/isswf-director.mjs`.
- Brief: J003 `brief-r1.md`. Authorization: `plan.md:13` (operator 2026-12-07, relaunch the research).
- Model: Sonnet 5.5 (declared), effort unknown.
- Outcome: complete, with the unknowns below.
- Base mismatch: brief r1 names base `231942cb`; this assignment's checkpoint and base are `5becd187`, and I read the clean working tree at `5becd187`. The git evidence tools were unbound and not used. Every path below is a working-tree read.

## Question
For a child coordinator launched by the director, compare (A) an interactive launch in a new terminal window with (B) a relay that passes questions and answers over the headless child's input. Cover Claude Code and Pi on Windows and Linux. State feasibility, effect on the run registry, capacity lock, grant and guards, cost, and a recommendation. Also say how (B) relates to J002's resume.

## Evidence
Observed Linux help: Claude Code 2.1.337, Pi 1.8.0. No Windows host was observed.
- `tools/isswf-director.mjs:105-110` `hostArgv`:
  - Pi runs `-p --mode json @prompt.md` with stdin ignored.
  - Claude runs `-p --output-format stream-json --verbose` with the prompt file as stdin.
- `:114` `detachedSpawn` uses `detached`, `windowsHide: true` and `shell: false`. The director exits after the spawn. `:83` says no `.cmd` shim or shell on Windows.
- `:171` counts only runs whose process is `alive`, under `launch.lock`.
- `:184` `run.json` holds pid, argv, grant and task hashes. It holds no session id.
- `:218-222` `claudeOutcome` takes the last `result` event.
- `:247` `piOutcome` demands exactly one `agent_settled`.
- `:255-274` `runState` reads the stream file.
- `docs/en/operations.md:260`: a headless Claude session cannot ask for permission, and results move only through files.
- `docs/en/operations.md:258` lists the capacity and lock rules.
- `docs/en/operations.md:129-137` describes the plan-commit guard.
- Session-id sources already in the repo:
  - `tools/isswf-review-launch.mjs:142` reads `init.session_id`.
  - `tools/token-native-summary.mjs:53` reads `result.session_id`.
  - `tools/isswf-pi-launch.mjs:74` reads the Pi `session` event `id`.
- Claude help:
  - `--input-format stream-json` works only with `-p` (:122-125).
  - `--permission-prompts host|none` (:154-161).
  - `--resume [id|name]` (:210), `--session-id <uuid>` (:225), `--fork-session` (:103).
  - The trust dialog is skipped only in `-p` (:170-176).
  - `--bg` and `attach` (:32-39, :269-273).
  - `--max-budget-usd` works only with `--print` (:130).
- Pi help:
  - `--mode rpc` (:23).
  - `--session <path|id>` (:27) and `--session-id <id>` (:28, "current directory's existing session").
  - `--continue` takes the most recent session in the directory (:25).
  - Interactive `pi "prompt"` and `@file` (:83-86).
- `tests/claude-reviewer-tools.mjs:20` is the only repo use of `--input-format stream-json`.
  - It ran on pinned Claude 2.1.299.
  - It sends only `control_request` lines, never a user message.
- Nothing in the repo uses Pi `--mode rpc`.

## Option A: interactive launch in a new terminal window
- **Feasibility.**
  - Both hosts start interactive with a prompt argument: `claude "<prompt>"` and `pi "<prompt>"`.
  - `--session-id` can pre-assign the session id on both.
  - Terminal discovery is not portable. Linux has no standard terminal command and the repo has no code for it. Windows needs `wt.exe` or a console created by `detached`; neither is in the repo or observed.
  - The current spawn would need `windowsHide: false`. Starting a terminal through `start` needs a shell, which the repo forbids (`:83`).
- **Upside.**
  - The operator can answer ask-tools and permission prompts directly.
  - This removes the headless limit at `operations.md:260`.
  - Claude then shows its workspace trust dialog, and the operator approves in the child window.
- **Registry.**
  - There is no `stream.jsonl`, so `runState` can never read a terminal event. Every run would end `failed terminal-missing`.
  - The recorded pid would be the terminal's, not the host's, so `pidAlive` and the capacity count would be wrong.
  - Fixing this needs a wrapper process that runs the host with inherited stdio and writes its exit code to the run directory, and a reader for the host's session transcript. Both are new machinery.
- **Objective check.** `plan.md:77` says "without leaving the director". A fails this literally: the operator answers in another window.
- **Variant `--bg` and `attach` (Claude only).** The help lists it, but I observed no behavior: output format, permissions, Windows. Pi has no equivalent in its help.

## Option B: relay over the child's input
- **Claude stream-json.**
  - With `-p --input-format stream-json` the process can stay alive across turns. The help calls this "realtime streaming input".
  - Not observed: the user-message line shape, whether the process stays idle after a turn, and whether hooks and guards run in this mode.
  - The repo test sends only control requests.
- **Pi `--mode rpc`.** The protocol is unknown. The help gives no message shape, and Pi's `ask_question` tool (named in a help example) is not observed in rpc or headless runs.
- **Transport cost.**
  - `launch` gives the child a file as stdin and the director exits.
  - A live relay needs a new long-lived process that holds stdin and watches an inbox file.
  - On Windows that process, its pipes and detach behavior are unobserved. This is an inference and the main cost driver of B.
- **Registry changes.**
  - A mid-session Claude `result` makes `runState` report `finished` while the process is still alive.
  - A second Pi `agent_settled` makes `piOutcome` return `failed no-successful-terminal`.
  - An idle child waiting for an answer holds a capacity slot, because capacity counts `alive`.
  - Ceilings (`--max-turns`, `--max-budget-usd`) would cover the whole process. Whether they count across turns is unknown.
- **Real differentiator.** Only a live B with Claude `--permission-prompts host` could relay a permission prompt. Whether to route approvals through the director is an authority question for the operator, not an engineering choice.

### Variant B': resume-per-answer
- Flow: the child ends its turn with numbered questions, as today. The director records the session id, shows the operator the questions, then runs `claude --resume <id>` or `pi --session <id>` with the answers.
- This is J001 (quoted question/answer pairs) plus J002 (`continue`) plus J006 (marker for a finished run whose result holds questions). It needs no new transport.
- Session id: Claude from `init` or `result` events, Pi from the `session` event. Alternatively pre-assign with `--session-id`. `run.json` must start recording it (`:184`).
- Registry: every continuation is a new launch under the lock. The inventory check, capacity count and a newly recorded grant apply, as `plan.md:49` already requires of J002.
- Limits:
  - The child "asks" only by ending its turn. It cannot pause mid-sequence.
  - It cannot relay a permission prompt.
  - Ceilings restart per continuation, and Pi has none (`:153`).
  - Claude must resume in the same project directory. This is an inference; the help does not say so.
  - Pi's help ties `--session-id` to the current directory.
  - Use full Pi ids, because `--session` also accepts partial ids.
  - Prompt-cache behavior across a resume is unobserved.

## Guard and authority impact
- The dispatch guard (`hooks/register.tsx`) and the plan-commit guard run inside the child's host on `Bash` and `git commit` calls. The director has neither.
  - Headless guard refusals were observed on Windows for both hosts (`operations.md:260`, I0070/J003; Linux not observed live).
  - Not observed: guards in Claude stream-json mode, in Pi rpc mode, or in an interactive child launched by the director.
  - In an interactive window the project's own guards should apply, but that is an inference.
- Grant: the grant is hashed per launch (`:184`).
  - A and live B let the operator or the relay add instructions after launch, so the recorded grant no longer bounds what the child was told.
  - B' re-records per continuation.
- Product decision for the operator: is the operator's answers file the continuation's grant, or must a separate grant file still be supplied when an answer carries new consent ("yes, merge")?
- The director must pass answers verbatim. No agent message is the operator's consent.

| Check | A | live B | B' |
| --- | --- | --- | --- |
| "Without leaving the director" (`plan.md:77`) | no | yes | yes |
| Run, grant, capacity recorded | needs wrapper | needs registry change | already, via J002 |
| Capacity held while waiting | until window closes | yes | no |
| Permission prompts relayed | yes | possible, authority question | no |

## Cost
- A: a new terminal launcher per platform, a wrapper and transcript reader. Estimate L, with high platform risk.
- Live B: a supervisor process, a protocol probe per host, parser changes for multi-turn streams, and tests on two OSes. Estimate L.
- B': mostly covered by J001, J002 and J006. The remaining work is S.
- Model cost: resume re-sends the session context on every answer, and live B has the same cost once its cache has expired. I did not measure either.

## Unknowns
- All Windows behavior of A and B: terminal windows, detached stdin, stream-json, rpc, resume.
- Claude stream-json user-message shape, idle behavior, and guard activity.
- Pi rpc protocol, `agent_settled` per turn, `ask_question` availability.
- Whether Claude resumes from a different cwd.
- Whether a hook-blocked or permission-denied resume behaves like a first run.
- `--bg` and `attach` behavior.

## Recommendation
Build B' only: no live relay, no window.
- It meets the J004 objective and acceptance, and it reuses J002's capacity and grant handling.
- It adds no process that survives the director.
- Defer live relay and the interactive window as proposals in `docs/en/future-actions.md`. They need protocol probes first and grant no work.

Proposed J004 split (a proposal; I add no jobs myself). J004 depends on J002 and J006, so it does not duplicate `continue` or the waiting marker.
1. **S: question convention.** Add a fixed line to the director's prompt telling the child to stop with numbered questions when it needs a decision, and update the skill and the en/es docs. This touches `buildPrompt` at `:103` and its tests.
2. **S: answers into `continue`.** An `--answers-file` option on `continue` whose text becomes the new recorded grant or sits beside it, per the operator's decision above. Include tests.
3. **S: live observation.** One Linux and one Windows run of ask, answer, resume against a real coordinator on both hosts. It costs model calls and needs the operator's go.
