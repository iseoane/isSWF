# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J001, r1
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-24 that start I0129 and say what to count.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j001-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the report, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0129-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: one command shows what a recorded agent run spent on calls that gave nothing.
- Why this work is needed: nine recorded runs of I0128 held 23 failed tool calls, found by hand. The causes repeat: a guard refusal, a read the launch does not allow, a result over a limit. A retrospective needs that list without another model.
- Size: S.
- Indicative time: about 25 minutes, a guide and not a limit: a new command with its tests and guides.

## Scope and acceptance

- Impact map: read at `9833712b`; line numbers can move.
  - A record directory of `isswf dispatch` holds `run.json` (agent, role, initiative, job, model, startedAt), `stream.ndjson` and `result.json` (status, usage). `docs/en/dispatch.md` describes them.
  - `tools/isswf-trace-reads.mjs` and its core are the model to follow: a core without Node imports, a `cliResult(argv)`, exit codes and a 256 MiB stream limit.
  - A tool call is a `session/update` line with `params.update.sessionUpdate` `tool_call` or `tool_call_update` and a `toolCallId`. A failed one has `status: "failed"` in an update.
  - The tool name is in `_meta.claudeCode.toolName` on Claude, else in `name`, else in the first `title`. On Pi a later `title` is the text of the command, and it must never be printed.
  - The failure text is in different places: Claude, `rawOutput` as a string; Pi bash, `_meta.terminal_output.data` with `_meta.terminal_exit`; Pi read, `rawOutput.content[].text`; a cancelled call, `content[].content.text`; Codex, `rawOutput.exit_code`; OpenCode, `rawOutput.error`.
  - Texts seen in the records of this machine: `User refused permission to run tool`; `content-path-not-allowed`; `content-output-limit` and `exceeds maximum allowed`; `hook error: isSWF … guard` on Claude and `isSWF … guard:` on Pi and OpenCode; `File does not exist`, `ENOENT` and `EISDIR`; `No such tool available`; `InputValidationError`; `Blocked: sleep`; `Exit code N`.
  - A new command also touches `.factory/verification.json` (a row, and the hash of `tools/check-quality.mjs`), `tools/check-quality.mjs` (the test table and its result key), `tooling/quality/knip.json`, `tooling/quality/test-budgets.json`, `docs/en/architecture.md` with its Spanish mirror, and `CHANGELOG.md`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: a new `tests/isswf-run-waste.mjs`, and a case in `tests/isswf-foreign-projects.mjs`.
  - Build: the release packs `tools/`; the package checks of the job tier cover the new files.
  - Dead code: Knip needs the entry of the command.
  - Duplicated logic: `readPaths` in `tools/isswf-trace-reads-core.mjs` already joins the updates of a call. Share that step if both can use it without changing what `readPaths` returns.
- Included paths or behavior:
  - `node tools/isswf-run-waste.mjs --dir <absolute directory>...`, repeatable. A directory is a record directory, or a parent whose direct subdirectories are record directories.
  - One JSON object: a list of runs, the most waste first, and the totals by cause. Waste order: failed calls, then repeated identical calls, then tokens.
  - Each run: its record directory name, agent, role, initiative, job and model when known, status, tool calls, failed calls grouped by tool and cause, repeated identical reads and commands as counts, and the reported tokens.
  - Causes are a fixed list of words: guard refusal, permission denied, path not allowed, over a limit, not found, no such tool, invalid input, command failure, cancelled and other.
- Explicit exclusions: a score or a judgment by a model; a change to what `isswf dispatch` records; the panes; the retrospective procedure (J002); token prices; deleting or moving records.

- Acceptance criteria:
  1. For each record directory the command reports the fields above, for a Claude run and a Pi run, with the cause taken from the place where each host puts the text.
  2. A failed call counts once, however many updates it has. A call that repeats the same tool with the same input counts as repeated, and the first one does not. A read of another range of the same file is not a repetition.
  3. The runs with the most waste come first.
  4. The output holds tool names, causes, counts and the run's own fields. It never holds the text of a command, a path that a tool read, a file or a result. A tool name that is not a short plain word is shown as `other`. A test puts a marker in every free text of a record and proves that none is printed.
  5. A missing, damaged or oversized record gives a named result for that run, and the others are still reported. A partial last line of a live run is not damage. The exit code says whether every run could be read.
  6. It starts no process, uses no network and writes nothing.
  7. It works for a project without any folder of this repository, on Linux and Windows paths, with a test in `tests/isswf-foreign-projects.mjs`.
  8. `docs/en/dispatch.md` and its Spanish mirror describe the command, its causes and its limits: Codex and OpenCode records are read as far as they hold the same fields. The changelog has one line.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-run-waste.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/isswf-trace-reads.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tests/unrun-tests.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The command over the recorded runs of I0128 and I0129 on this machine, with its time and the number of runs. The record holds only counts.

- Selected methods and required evidence:
  - isswf-tdd: one failing test commit before the command exists, for criteria 1 and 4, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides gain a section.
  - isswf-interview: not selected: the acceptance is approved and says what to count (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: not selected: a new read-only report; no existing contract changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: criteria 4 and 5 need negative cases.
  - isswf-debug: not selected: there is no defect.
  - isswf-tdd: selected: a fixture record makes a cheap test.
  - isswf-e2e: not selected: no user journey.
  - isswf-security: not selected: it reads local records of the same user, and criterion 4 bounds what it prints.
  - isswf-performance: not selected: no budget; the record states the observed time.
  - isswf-observability: not selected: it reads what is already recorded.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 4 and 5. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the new code.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The command ships to other projects. Its fixtures use invented names, and criterion 7 covers a project of another kind.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for free text of a record that can reach the output, and for a failed call with the wrong cause.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 50429fe3cde62d6f2a7c2a8c71f0628d474c6ed3
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J006, so that a run without a job is not grouped under one.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0129/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j001-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
