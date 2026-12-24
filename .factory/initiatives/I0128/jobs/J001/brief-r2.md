# Job brief

## Identity and authorization

- Job ID and brief revision: I0128 J001, r2
- Source issue or request: `.factory/initiatives/I0128/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-24, which quote the operator's start ("3 no crees la issue corrigelo ya").
- Request mode: started. This revision only puts the acceptance and check fields of r1 in the form that review preparation reads, and adds the check of the test file that A001 created. Scope and acceptance are those of r1.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0128-j001-a001` in its worktree only: no package installs, network or model calls, and no real `claude` or `pi` process. Tests use fake children and temporary directories, never the user's own director state.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations, the live probe on the candidate and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0128-J001-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: `node tools/isswf-director.mjs message --run <run id> --message-file <absolute file>` hands the operator's exact text to a coordinator that the director started, while it works, without stopping it.
- Why this work is needed: today the director can only wait for the run to end or stop it. The operator met this and asked for it to be fixed now.
- Size: M, a new command, one delivery for each host and a changed launch contract.
- Indicative time: about 30 minutes, a guide and not a limit. Source: the coordinator's estimate from the size; no median for this kind of M job was measured.

## Scope and acceptance

### Proven design

The coordinator proved this design on Linux with Claude Code 2.1.354 and Pi 1.10.0, 2026-12-24, with throwaway prototypes. Follow it; report a reason to deviate instead of improvising another mechanism.

1. **Mailbox.** `launch` and `continue` create a private `inbox/` in the run directory and record in `run.json` that the run has a mailbox. `message` writes one file per message with a sortable unique name, through a temporary file and a rename. A delivery claims a message by renaming it first and reads the renamed file after, so two hooks that run at the same time never deliver it twice. The renamed file is the mark that it was handed to the host.
2. **Claude Code.** The director writes a settings file in the run directory and passes `--settings <path>`. It holds only `hooks`: one command hook for `PostToolUse` and one for `Stop`, in exec form (`command` is the absolute Node executable, `args` holds the script and the run directory), so no shell reads a path.
   - `PostToolUse` prints `hookSpecificOutput.additionalContext` with the claimed messages.
   - `Stop` prints `{"decision":"block","reason":<text>}` with the claimed messages. It does not look at `stop_hook_active`: each message is consumed once, so it cannot loop.
   - In `claude -p` neither event fires while the coordinator waits for a background command, which is how a coordinator waits for its agents. So, when the `Stop` input has a non-empty `background_tasks`, the hook keeps the stop waiting and checks about twice a second. It returns a message as soon as there is one. It returns nothing as soon as the run's own `stream.jsonl` has a `task_notification` line for any `task_id` listed in the input, because Claude Code holds that notice until the hook ends. Read only complete lines, and do not read the whole stream again at each check.
   - It waits only when every listed task has type `shell` or `subagent` and `session_crons` is empty; otherwise it returns at once. It also returns when the stream cannot be read, and when the run's process is gone. Give the hook a `timeout` of a day, because the default ends it earlier.
   - The hook does nothing when the input has an `agent_id` (a subagent of that session).
   - Claude Code caps hook text at 10,000 characters, and overrides a stop hook after eight continuations in a row without a tool call. So a message is limited to 8 KiB, one delivery stays under the cap with its labels, and messages that do not fit wait for the next event.
3. **Pi.** The director adds `-e <factory root>/tools/<extension>.mjs` and a flag that the extension registers with `pi.registerFlag`, whose value is the run directory. On `turn_end` and `agent_before_settle` the extension returns `{ entries: [...event.entries, { type: 'custom_message', customType, content, display: true }], continue: true }`. It claims only when the turn completed (`event.outcome === 'completed'` for `turn_end`), because Pi drops the continuation of a failed or aborted turn. Without the flag it does nothing. A Pi run does not wait for background work, so there is no waiting part.
4. **Text.** Each message is inside a fence, as `fenced` does, under a label that says it is the operator's verbatim message from the director's session, inside the grant the run already has. The launch prompt gets one sentence that says such messages can arrive, how they are labelled, and that they do not widen the grant.
5. **Any fault leaves the session as the host would run it.** A hook or extension that fails prints nothing and exits 0.

- Impact map: read at the target base.
  - `tools/isswf-director.mjs`: `readOperatorText` (:98) for the message file, `fenced` (:120), `buildPrompt` (:125), `hostArgv` (:161, with the comment about `--settings` at :164), `startRun` (:231), `launch` (:304), `continueRun` (:361), `runState` (:453), `status` and `list` (:500 onward), `SPECS`, `parseArgs` and `main`.
  - `tools/isswf-director-pane-core.mjs`: `readRun` and `readDirectorRuns` read `run.json` with an exact set of files; both panes use it. They must keep working with old and new run directories. The panes do not have to show messages.
  - `tests/isswf-director.mjs`: argv expectations at :120-270 and :548-575, the forbidden flags at :143 and :570, the spawned argv at :1245. `tests/isswf-projects.mjs` covers the pane core.
  - Existing hooks as examples: `tools/isswf-compaction-claude-hook.mjs`, `tools/isswf-memory-use-claude-hook.mjs`, `tools/isswf-compaction-pi-extension.mjs`.
  - Packaging and checks: `tools/factory-package.mjs`, `tools/check-quality.mjs`, `tooling/quality/knip.json`, `tooling/quality/test-budgets.json`, `.factory/verification.json`, `tests/release-package.mjs`.
  - Text: `docs/en/projects.md` and `docs/es/projects.md` ("Handing a task to a project's coordinator": the commands, the no `--settings` sentence, the host launch lines, the run directory and the limit "no messaging between sessions"), `docs/en/architecture.md` and `docs/es/architecture.md` (tool ownership), `docs/en/reference.md` and `docs/es/reference.md` (the director skill), `.agents/skills/isswf-director/SKILL.md`, `.agents/skills/isswf-director/references/handoff.md`, `CHANGELOG.md`, `tooling/quality/stale-statements.json`.

- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: `tests/isswf-director.mjs` covers launch, continue and status with a fake spawner; nothing covers a hook of a director run.
  - Build: none; the package tests check the file lists.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: claiming, labelling and size rules live in one module that the hook, the extension and the director share.

- Included paths or behavior: the proven design, `message` in the CLI, the counts in `status` and `list`, tests, guides in both languages, the director skill and the changelog entry under `## Unreleased`.
- Explicit exclusions: showing messages in the panes, messages from the coordinator to the director, messages to a session that the director did not start, waking a coordinator that waits inside one foreground tool call, and the proposal in the plan about `finished`. No entry in `hooks/hooks.json` or in `pi.extensions` of `package.json`.

- Acceptance criteria:
  1. `message` writes the exact text and reports the run and the message. It refuses, with a named code each: an invalid run id, a run that does not exist or whose record cannot be read, a run whose process is gone, a run without a mailbox (started by an earlier version), and a file that is not a regular UTF-8 file with text or is over 8 KiB. Liveness is `alive`, not `state`, because a waiting run already shows `finished`.
  2. The generated settings file has the single key `hooks`, with only those two events. A test replaces the old "never `--settings`" check with this one. `--add-dir`, `--bare` and permission modes stay forbidden.
  3. Claude hook: a pending message is returned on `PostToolUse` and on `Stop`; nothing is printed without one; two simultaneous hooks deliver it once; an `agent_id` input delivers nothing and leaves it waiting.
  4. Claude hook, waiting: with a running `shell` task it returns a message that arrives later, and returns nothing when the stream reports the end of a listed task. It returns at once without tasks, with a task of another type and with a scheduled job.
  5. Pi extension: a message is returned on `turn_end` and on `agent_before_settle` with the earlier entries kept; a failed or aborted turn leaves it waiting; without the flag nothing happens.
  6. `launch` and `continue` attach the delivery on both hosts, and `--dry-run` shows it and writes nothing.
  7. `status` and `list` give the number of waiting and of handed-over messages, and a run that ended with waiting messages shows them. The text says "handed to the host", not "read".
  8. A project of another kind works the same: a test uses a project directory with a space in its path, without this repository's folders. A Windows path in the settings is covered by a test of the generated file.
  9. The guides say when each host delivers a message, that a coordinator inside one long foreground call gets it when that call ends, that a message does not widen the grant, and that Windows is covered by tests only. English and Spanish say the same. The replaced statements are in `tooling/quality/stale-statements.json`.
  10. The director skill tells the director to use `message` when the operator wants to say something to a live run, with the operator's exact text, instead of stopping it, and `continue` with a grant when the operator widens the scope.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director.mjs .`
  - `node tests/isswf-director-mailbox.mjs .`
  - `node tests/isswf-projects.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/release-package.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

A new test file for the hook and the extension is welcome if it keeps `tests/isswf-director.mjs` within its time and process budget; then it joins the quality runner and the verification manifest. A test that waits uses short intervals that the test sets, not real seconds.

- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-director.mjs .` or the new test file: a commit that only adds the tests fails, and the commit that adds the behavior passes.
  - isswf-security: a short threat note in the attempt: who can write a message, what text the coordinator receives as the operator's, what happens with a run directory that is not the run's own, and why the settings file gives no permission.
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes guides in both languages and a skill.
  - isswf-interview: not selected: the operator asked for the fix now and the design leaves no product question open (Decisions 2026-12-24).
  - researcher: not selected: the coordinator read the host documentation and ran the probes.
  - planner: not selected: one job with a proven design.
  - design principles: selected: a new contract between the director, a hook and an extension.
  - execution principles: selected: concurrent hooks claim the same messages.
  - verification principles: not selected: no defect with an unknown cause.
  - isswf-debug: not selected: the cause is known, there is no channel.
  - isswf-tdd: selected: the hook and the command have cheap behavioral seams.
  - isswf-e2e: not selected: the coordinator runs one live probe for each host on the candidate.
  - isswf-security: selected: text enters a running agent as the operator's words.
  - isswf-performance: not selected: other sessions load nothing.
  - isswf-observability: not selected: the counts in `status` are enough.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: where the shared rules live and why. `.agents/roles/references/execution-principles.md`: how a message is claimed once. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a message that is lost or delivered twice, a hook that keeps a finished session open or delays the notice of a finished agent, and any permission the settings file could add.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): cfe1b0adce51f34168d35935098a81635ed52a09
- Referenced input paths: `.factory/initiatives/I0128/plan.md`, `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`
- Grounding or prior evidence: the impact map and the proven design. Feasibility for each host: Claude Code 2.1.354 and Pi 1.10.0 observed live on Linux; Windows is not observed, and the exec form of the hook needs no shell there.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0128-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0128/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0128-j001-a001`, integrated into `initiative/I0128`.
- Finite cumulative actor/correction-call and cost limits: 2 worker calls, 4 review rounds and 2 correction cycles in total (Decisions 2026-12-24); subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
