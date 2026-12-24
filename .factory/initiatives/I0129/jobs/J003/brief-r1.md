# Job brief

## Identity and authorization

- Job ID and brief revision: I0129 J003, r1
- Source issue or request: `.factory/initiatives/I0129/plan.md`, J003.
- Trusted authorization reference: the plan Decision of 2026-12-24 that adds J003.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0129-j003-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the state rule, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0129-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a coordinator that waits for background work shows as running until its process ends.
- Why this work is needed: Claude Code writes a `result` event each time the coordinator ends a turn. While it waits for a background command the process lives, but `status` and both panes call the run finished. The operator could start a second one for the same task.
- Size: S.
- Indicative time: about 25 minutes, a guide and not a limit: one rule, two panes and their tests.

## Scope and acceptance

- Impact map: line numbers are of `bdd93770`; the four code files are unchanged since then.
  - `tools/isswf-director.mjs`, `runState` (473): it knows `alive`, and returns `finished` for a live process whose stream has a `result`. `status` and `list` print its value.
  - The same file reads that state in two places. `launch --follow-up` refuses a run that is not `finished` (347). `continue` refuses one that is not `finished` or is alive (399). The session limit counts `alive`, not the state.
  - `tools/isswf-director-pane-core.mjs`: `readRun` (278) decides from the files only and gives `finished`, with `waiting` and `questions`. `runLines` (464) draws the Pi widget. `runCard` (623) and `directorView` (654) draw the Claude pane, where a run with a `live` line is drawn as an agent and left out of the runs card.
  - `hooks/register.tsx`: `liveCoordinators` (713) probes only runs that are not `finished`. `pidAlive` of `runsHost` (644) starts one process for each probe and returns `false` when the probe itself fails. Both panes draw every few seconds.
  - `tools/isswf-initiatives-pi-extension.mjs`: the director widget (about 1381) reads the runs and checks no process. Its `pidAlive` (164) uses `process.kill(pid, 0)`, which starts nothing.
  - Tests: `tests/isswf-director.mjs`, `hooks/register.test.tsx` (about 2057), the Pi extension's tests and `tests/isswf-foreign-projects.mjs`.
  - Guides: `docs/en/projects.md` (the `message` line says that a waiting coordinator already shows `finished`; the `--follow-up` and `status` lines), `docs/en/reference.md` (the director panel), their Spanish mirrors, `.agents/skills/isswf-director/` if it says the same, and `CHANGELOG.md`.
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new file is needed.
  - Dead code: Knip covers a new export.
  - Duplicated logic: the rule belongs in one place for both panes, with the process check passed in, as `readRunsByProject` takes `pidAlive`.
- Included paths or behavior:
  - A live process means `running`, whatever its last `result` says. `status` keeps `result` (and `truncated`) and gives a `note` that says that the turn ended. It gives no `endedAt`.
  - A pane that finds the process alive shows the run as running. Its questions for the operator stay visible as such: a Claude pane run with questions appears with the agents and also in the runs card.
  - A pane that cannot check the process (no pid in the record, or a probe that fails) shows when the last turn ended and that the process was not checked. It does not say finished.
  - A finished run found dead is not probed again by the Claude pane in that session, so an open pane does not start processes for old runs on each draw.
- Explicit exclusions: a change to the session limit, to `message`, to the hold of the stop, or to what a run records; detecting a process id that the system gave to another program, which the guide states as a limit; the subagent lines.

- Acceptance criteria:
  1. For a live process whose stream ends in a `result` event, `status` and `list` report `running` with the note, and `status` keeps the result text. When the process has ended, the run is `finished` or `failed` as today.
  2. The Claude pane and the Pi widget show that run as running, and as finished or failed after the process ends.
  3. The number of questions stays visible in both panes while the process lives and after it ends.
  4. A pane that cannot check the process does not call the run finished.
  5. The session limit counts the same runs. `--follow-up` and `continue` refuse a run whose process lives, with their present codes, and the guide says so.
  6. With only finished runs whose processes are gone, a second draw of the Claude pane starts no process for them. A test counts the probes.
  7. It works for a project of another kind, with a case in `tests/isswf-foreign-projects.mjs`, and with the Windows probe (`tasklist`) in a test.
  8. The guides in both languages agree with the behavior, and the old sentence goes to `tooling/quality/stale-statements.json` in both languages. The changelog has one line.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
  - The pane's own tests (`hooks/register.test.tsx`) and the Pi extension's test through their rows of the job tier.
  - The operator tries the pane before the initiative closes.

- Selected methods and required evidence:
  - isswf-tdd: one failing test commit for criterion 1 and the pane rule, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the behavior and the acceptance is approved (Decisions 2026-12-24).
  - researcher: not selected: the event was observed in the probes of I0128 J001.
  - planner: not selected: one small job.
  - design principles: not selected: one state gets the meaning that its description already gives; no module boundary changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: a defect, with negative cases for criteria 4 and 6.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the existing fixtures make a cheap regression test.
  - isswf-e2e: not selected: the operator tries the pane.
  - isswf-security: not selected: the check is by process number, as today, and no permission changes.
  - isswf-performance: not selected: criterion 6 bounds the added cost with a count.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 4 and 6. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The guard rule of the operator holds: the panes stay opt-in and read nothing in a project without isSWF.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a view that still says finished for a live run, and for a question that disappears.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 9fb44870523949e8cafd86ff5c457ab8284baaaf
- Referenced input paths: `.factory/initiatives/I0129/plan.md`
- Grounding or prior evidence: the impact map; `.factory/initiatives/I0128/plan.md`, Proposals.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None. It runs last, so that the operator tries the pane once.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0129-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0129/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0129-j003-a001`, integrated into `initiative/I0129`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
