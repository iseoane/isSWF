# I0129: See the wasted work of each agent run

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-24: Origin and start of I0129. The operator asked whether a Warp article on self-improvement loops for software factories (https://x.com/warpdotdev/status/2135794237148922335) holds anything useful. The coordinator recommended two things: a command that finds wasted work in the recorded runs without another model, whose worst cases go to the retrospective, and a rule that a retrospective's change to a skill revises the whole skill instead of adding a paragraph. It advised against a model that scores runs and against scheduled automation, and proposed a small initiative that starts after I0128 closes. The operator answered "Si me gusta tu propuesta!". This starts both jobs once I0128 is closed. No release is requested.
- Coordinator 2026-12-24: What to count. A first measure of nine recorded runs of I0128 found no identical repeated read and 23 failed tool calls: repeated failures of the record check, refusals by a guard, reads the launch does not allow, and results over a display or size limit. The command therefore puts failed and refused calls first. Repeated reads are counted too, because runs in other projects may differ.
- 2026-12-24: J003 added to I0129. The coordinator asked whether the open proposal of I0128, a Claude Code run that waits for background work and is shown as `finished`, should be one more job of this initiative. The operator answered "Ok".
- 2026-12-24: J004 added to I0129. The close report of I0128 asked whether to add a small job that splits `tests/bun-release.mjs` in two, because the script takes about 40 s alone against a maximum of 48 s and fails when the machine is loaded. The operator answered "Ok a los 3 puntos!".
- Coordinator 2026-12-24: J004 goes first, because every later check run of this initiative includes that test. `tests/bun-release.mjs` has no row in the verification file: its entry there is a named exemption in `tests/verification-ci-coverage.mjs`, and the new script gets the same one.

## Proposals

- The command guard refused two worker calls as package acquisition in I0128 (J002 A001 and J003 A001) that ran a Python script to edit a file. The cause was not investigated; it may be a false refusal. The operator decides whether to look at it.

## J001

- Status: pending
- Size: S, one read-only command over a record format that another tool already reads
- Objective: One command shows what a recorded agent run spent on calls that gave nothing
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Write the brief after I0128 closes.

### Acceptance

- Given one or more record directories of `isswf dispatch`, the command reports for each run its tool calls, the failed ones grouped by kind and cause (guard refusal, denied permission, result over a limit, command failure), repeated identical reads and commands, and the tokens the run reported.
- It lists the runs with the most waste first. It starts no model, uses no network and changes nothing.
- The output names tools, causes and counts, and never the text of a command, a file or a result.
- It reads runs of Claude Code and Pi. A missing, damaged or oversized record gives a named result for that run and does not stop the others.
- It works for a project of another kind, with a test there.
- The guides in both languages describe it.

## J002

- Status: pending
- Size: S, one procedure and its template
- Objective: A retrospective uses the measured waste, and its changes to a skill keep the skill short
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Write the brief after J001 is integrated.

### Acceptance

- The retrospective procedure runs the command of J001 over the runs of the initiative that still have their records, and says so when there are none. The template has a place for the result.
- A proposal that changes a skill, a profile or a guide says what it replaces or removes. A proposal that only adds text says why nothing can go.
- The guides in both languages agree with the procedure.

## J003

- Status: pending
- Size: S, one state rule and the three places that show it
- Objective: A coordinator that waits for background work shows as running, not as finished
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Write the brief after I0128 closes.

### Acceptance

- A Claude Code run whose process is alive and whose stream already holds a `result` event shows as running in `status`, in the Claude Code pane and in the Pi widget. A view that cannot check the process says what it knows and does not call the run finished.
- When the process ends, the run shows as finished or failed, as today.
- The questions that a run left for the operator stay visible, and the limit on sessions counts the same runs as today.
- It works for a project of another kind, on Linux and Windows, with tests.
- The guides in both languages agree with it.

## J004

- Status: in-progress
- Size: S, one test script split in two
- Objective: The Bun release test no longer fails its time limit when the machine is loaded
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: A worker writes attempt A001 from brief r1.

### Acceptance

- The checks of the migration from the old release run in a test script of their own. Together the two scripts check everything that the one checks today.
- Each script stays well under 80 % of its time limit when it runs alone, with the measured times recorded.
- Both scripts have their entry in the verification file, the budgets file and CI, on the platforms where the one runs today.
- No time limit or budget rule is relaxed.
