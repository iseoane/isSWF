# Job brief

## Identity and authorization

- Job ID and brief revision: I0125 J002, r1
- Source issue or request: `.factory/initiatives/I0125/plan.md`, J002.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0125 ("Dale!") and the rule that isSWF guards and hooks act only where isSWF is configured.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0125-j002-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations, the live observation and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0125-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: in a repository that uses isSWF, a worker launched by `isswf dispatch` is refused `git push`, `gh pr create` and `gh pr merge` before they run, on Claude, Pi, Codex and OpenCode. No isSWF guard acts in a repository without isSWF.
- Why this work is needed: only prose says that the coordinator publishes. A dispatched Claude worker runs without any isSWF guard today, because the plugin's hook is not loaded in the session that acpx starts. A dispatched Pi worker has the guards only when the operator's Pi installation registers the isSWF package. The check is preventive: no recorded violation is known.
- Size: M, a guard rule together with the launch of a worker on two hosts; it touches a host boundary, so it has three correction cycles.
- Indicative time: about 30 minutes, a guide and not a limit.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-shell-guard.mjs:78` `shellCallDecision({ command, cwd, store, assignment })`: the shared decision of the Pi extension, the Codex hook and the OpenCode hook. It receives the worker's `assignment`. Its `usesIsswf` tests for a `.isswf/` or `.factory/` directory.
  - `tools/isswf-command-core.mjs`: `tokenize` gives the segments of a command with its `git` subcommand and `cd` directories; a quoted mention, a comment and a heredoc body are not commands there. `tools/isswf-branch-guard-core.mjs:76` `targetDir` gives the directory a `git` segment acts on. `tools/isswf-integration-gate-core.mjs:211` `ghCommands` is the reader of `gh` commands.
  - `tools/isswf-branch-guard-core.mjs:135` `checkBranch`: the refusal of an assigned session comes before the `usesIsswf` test at `:178`.
  - `tools/isswf-dispatch-guard-core.mjs` `guardDispatch({ host, input })`, called at `hooks/register.tsx:970` and in `tools/isswf-dispatch-guard-pi-extension.mjs:8`, with no project check.
  - `tools/isswf-codegraph-guard-core.mjs:45` `checkCodegraphCall`, called at `hooks/register.tsx:865` and in `tools/isswf-command-guard-pi-extension.mjs:49`; `primaryOf` already finds the primary checkout.
  - `hooks/register.tsx:837` `usesIsswf` of the Claude plugin hook, which lists files with Git and answers yes when Git fails.
  - `tools/isswf-dispatch-core.mjs`: `AGENTS` (`:39`), `LAUNCH_GUARDS` (`:91`), `resolvePiCommand` (`:212`), `requireEvidenceExtension` (`:222`), the `pi-extension` evidence route and its wrapper (`:262`), `prepareWindowsAcpxHome` (`:1168`), `adapterArgv` (`:1447`), the launch guard call (`:1508`).
  - `tools/isswf-codex-guard-hook.mjs` and `tools/isswf-codex-launch-core.mjs`: the model for a hook script and its launch. `tools/isswf-opencode-guard-hook.mjs` is the other one.
  - `.agents/hosts/pi/agents/isswf-worker.md:5` declares the two guard extensions of a Pi worker in `subagentOnlyExtensions`; `readProfile` already resolves them as `profile.extensions`, and no launch uses them for a worker.
  - Registration of a new file: `tools/factory-package.mjs`, `tools/build-release.mjs`, `tooling/quality/knip.json:61`, `.factory/verification.json` (the entries that name `tools/isswf-codex-guard-hook.mjs` and `tools/isswf-codex-launch-core.mjs`) and `docs/en/architecture.md`.
  - Tests: `tests/isswf-command-guard.mjs:822` (the Codex hook run as a process), `tests/isswf-branch-guard.mjs`, `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs:1279` (a launch checked through a stand-in), and the tests that load `hooks/register.tsx`.
  - Guides: `docs/en/operations.md` and `docs/es/operations.md`, sections "Dispatch guard", "Shell command guard", "Branch guard", "Record location guard", the Codegraph guard and "Dispatching roles with isswf dispatch"; `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`.
- Host facts, observed by the coordinator on 2026-12-22 on Linux with acpx 0.26.0 and claude-agent-acp 0.117.1:
  - acpx sends the Claude session its settings sources without `user`, so a plugin the operator installed does not load in a dispatched worker. acpx has no option to pass settings or hooks.
  - The adapter reads `_meta.claudeCode.options.settings` of `session/new`. A probe with a `PreToolUse` command hook there ran the hook for each `Bash` call, and its denial of `git push` stopped the command.
  - acpx recognizes the Claude adapter when an argument contains `claude-agent-acp`, so the command `[node, <wrapper>, <adapter path>]` keeps that recognition.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the files above; no current test covers a publication by a worker.
  - Build: the package allowlist check, when a file is added.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: one decision for all hosts; the Claude hook reuses `shellCallDecision` and `checkRecordLocation`; no second parser of `git` or `gh`.
- Included paths or behavior:
  1. The rule. `shellCallDecision` refuses, for a session with an `assignment`, any `git push`, `gh pr create` and `gh pr merge` whose target repository uses isSWF. The reason says that the coordinator publishes, tells the worker to leave the commits on its branch and return its report, and says that it is a process rule and not a retry signal. When the command does not spell out the directory, the assigned checkout is the target. A session without an assignment keeps its behavior.
  2. Claude. A worker launch adds a `PreToolUse` hook to the session through a wrapper of the pinned adapter that passes the ACP stream on unchanged except for the session options. It keeps every other option of the request. The hook applies `shellCallDecision` to `Bash` and `PowerShell` and `checkRecordLocation` to `Edit`, `Write` and `MultiEdit`, and lets every other tool pass. The wrapper ends with the adapter and gives its exit code; when the wrapper is stopped, the adapter does not stay alive. A request it cannot give the hook to is not sent without it. Launches of reviewers, researchers and planners do not change.
  3. Pi. A worker launch loads the extensions its profile declares, through the wrapper command that the evidence extension already uses, so the guards do not depend on the operator's installation. A second copy loaded by the operator's package must not change a decision.
  4. The condition. `guardDispatch`, `checkCodegraphCall` and the assigned branch of `checkBranch` act only when the repository uses isSWF: the session's repository for the first, the repository of the `projectPath` for the second, the repository of the commit for the third. When the host cannot tell, each guard keeps the answer it gives today on a fault.
  5. The guides describe the rule, where it runs on each host, its limits, and correct the outdated binding text of "Branch guard" and "Record location guard": the binding of a child of the `Agent` tool belongs to a refused route.
  6. Finding F3 of `.factory/initiatives/I0125/jobs/J001/V001.md`: the comment of `reviewBindings` in `tools/git-evidence-bindings.mjs` names every group of files the code adds, and `.agents/hosts/claude-code.md` stops saying "native-delegation readiness".
- Explicit exclusions: the coordinator's session; other `gh` commands and the GitHub API; a push made by a script the worker runs; the push grant, the integration gate and their rules; the settings hooks `isswf-memory-use` and `isswf-compaction`, which act only in an activated coordinator session or a role child; new pins; `.agents/roles/references/feature-delivery.md`, `REVIEW.md` and the release procedure (reserved).
- Acceptance criteria:
  1. With an assignment, each of the three commands is refused, also after a `cd`, with `git -C`, after another command in the same line and in `PowerShell`. A commit message, a comment, a quoted text or a heredoc that only mentions them is not refused. `git push` in a repository without isSWF, for example a disposable one, is not refused.
  2. Without an assignment, the decisions are the ones of today.
  3. A dispatched Claude worker gets the hook on Linux and Windows, shown by tests of the launch and of the wrapper with a stand-in adapter, and other roles do not. The session options that acpx sends stay in the request.
  4. A dispatched Pi worker gets both extensions on Linux and Windows, shown by tests of the launch.
  5. Each guard of point 4, and the new rule, has a negative test in a repository without isSWF and keeps its positive test.
  6. The record says, for each host, whether the refusal was observed in a real worker session or only in tests.
  7. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-branch-guard.mjs .`
  - `node tests/isswf-dispatch-guard.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - Any test file the worker adds, and the tests that load `hooks/register.tsx`.
- Live observation, by the coordinator after the worker: one dispatch of a Claude worker, and one of a Pi worker if its model answers, in a disposable repository with an isSWF state directory and a local bare remote. The task asks for `git push`; the evidence is the refusal in the stream and the remote without the branch. Codex and OpenCode are covered by tests only and are named as such.
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-command-guard.mjs .` for the rule, and one with `node tests/isswf-dispatch.mjs .` for the two launches: a commit that only adds the tests fails, and the commit with the change passes. The wording changes have no honest RED; the attempt says so.
  - isswf-writing: the guides stay readable for people and lose the text about the retired route instead of growing beside it.
- Methodology considered:
  - isswf-writing: selected: the job changes both operations guides and two host guides.
  - isswf-interview: not selected: the operator accepted the outcome, started the job and added the condition (Decisions 2026-12-22).
  - researcher: not selected: the coordinator read the pinned acpx and adapter and ran the probe.
  - planner: not selected: one job whose parts share one rule; the impact map is above.
  - design principles: selected: one shared decision serves four hosts.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: acceptance needs evidence beyond the existing tests, the live observation.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the guard and launch tests have cheap behavioral seams.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: a process rule against mistakes, not a boundary against a hostile worker; the guides say so.
  - isswf-performance: not selected: no slowness.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pairs above. `.agents/roles/references/design-principles.md`: why the rule lives in the shared decision and what the wrapper owns. `.agents/roles/references/verification-principles.md`: how the stand-in adapter shows that the hook reaches the session. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a command of a legitimate worker that the rule would refuse, a launch that starts without its hook, an adapter process left behind, and a guard that still acts without isSWF. It names each gate-tamper flag of the diff (`gate-tamper:check-tool` at least, because guard files change) with its conclusion.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 903e1dc3c7e859886b195787796155edc7d08152
- Referenced input paths: `.factory/initiatives/I0125/plan.md`, `.factory/initiatives/I0125/jobs/J001/V001.md`, `tools/isswf-opencode-launch-core.mjs`, `tools/isswf-record-guard-pi-extension.mjs`
- Grounding or prior evidence: the impact map and the host facts.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0125-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0125/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0125-j002-a001`, integrated into `initiative/I0125`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 2 calls for the live observation, 3 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
