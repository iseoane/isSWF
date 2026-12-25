# I0129: See the wasted work of each agent run

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-24: Origin and start of I0129. The operator asked whether a Warp article on self-improvement loops for software factories (https://x.com/warpdotdev/status/2135794237148922335) holds anything useful. The coordinator recommended two things: a command that finds wasted work in the recorded runs without another model, whose worst cases go to the retrospective, and a rule that a retrospective's change to a skill revises the whole skill instead of adding a paragraph. It advised against a model that scores runs and against scheduled automation, and proposed a small initiative that starts after I0128 closes. The operator answered "Si me gusta tu propuesta!". This starts both jobs once I0128 is closed. No release is requested.
- Coordinator 2026-12-24: What to count. A first measure of nine recorded runs of I0128 found no identical repeated read and 23 failed tool calls: repeated failures of the record check, refusals by a guard, reads the launch does not allow, and results over a display or size limit. The command therefore puts failed and refused calls first. Repeated reads are counted too, because runs in other projects may differ.
- 2026-12-24: J003 added to I0129. The coordinator asked whether the open proposal of I0128, a Claude Code run that waits for background work and is shown as `finished`, should be one more job of this initiative. The operator answered "Ok".
- 2026-12-24: J004 added to I0129. The close report of I0128 asked whether to add a small job that splits `tests/bun-release.mjs` in two, because the script takes about 40 s alone against a maximum of 48 s and fails when the machine is loaded. The operator answered "Ok a los 3 puntos!".
- Coordinator 2026-12-24: J004 goes first, because every later check run of this initiative includes that test. `tests/bun-release.mjs` has no row in the verification file: its entry there is a named exemption in `tests/verification-ci-coverage.mjs`, and the new script gets the same one.
- 2026-12-24: J005 added to I0129. The I0128 retrospective proposed two fixes: the methodology report counts a resource as missing because of a sentence about another one (P1), and a one-line budget edit makes the job tier measure every test (P2). The coordinator asked whether to add both as one job right after J004. The operator answered "Si".
- 2026-12-24: The retrospective of I0129 is approved in advance. The operator wrote "Para 129 aprobada también la repro", which the coordinator read as "retro" and said so. It runs at the close without another question.
- 2026-12-24: J006 added to I0129. A dispatch without a job is recorded under the first initiative and job whose path its task text mentions. The coordinator asked whether to fix it in this initiative or leave it for later. The operator answered "Si", which the coordinator read as this initiative and said so. J006 runs after J005 and before J001, because J001 groups recorded runs by job.
- Coordinator 2026-12-24: J004 changes hands. The host stopped the worker of attempt A001 (dispatch `eb10a1dd-ed9c-4df0-886a-394fbcca5a3c`) because the machine was low on memory. No process of it remains, and its uncommitted work is intact. The brief allows one worker call, so the coordinator finishes the job inline under brief r2, which also uses less memory than another agent. The independent review does not change.
- 2026-12-25: J007 added to I0129. While the operator tried the director pane, their capture showed two older defects: a run whose questions were answered in a later run still says that it waits for the operator, and a failed run gives `result-success` as its reason. The coordinator asked whether to add both as one small job before the close. The operator answered "ok" with a new capture, which the coordinator read as yes and said so.
- 2026-12-25: triage of issues #113, #116, #117 and #118. The operator approved the solutions of the first three, including the change of the dispatch guard for #117, and asked to do all of them in one go. #118 is the second defect of J007 and asks for more, so J007 takes it under brief r2. The other three go in I0130, which starts when I0129 closes.
- 2026-12-25: The operator accepts the director pane (J003). The coordinator asked whether to accept it with what the operator had already seen, because the live case of a turn that ends while its process lives is shown only by automated tests. The operator answered "Si arregla" and then "Y ok", which the coordinator read as yes and said so.
- Operator 2026-12-24: retrospective accepted. Record: `.factory/retrospectives/2026-12-25-i0129.md`.

## Proposals

- The command guard refused two worker calls as package acquisition in I0128 (J002 A001 and J003 A001), and the cause was not known. Resolved: the I0128 retrospective (F5) found that both calls ran `npx --no-install prettier`, so the refusals were correct.
- A dispatch without a job record writes an initiative and job in its `run.json` that it takes from the text of the task: the researcher of the I0128 retrospective was recorded as I0067 J002. The panes could show that run under the wrong job. Accepted 2026-12-24 by the operator; I0129 J006.
- A run started with `--follow-up` records no link to the run whose questions it answers, so the panes still show the earlier run as waiting for the operator (J007 V001-F5, present before that job). `continue` records the link and does not have this gap. Accepted 2026-12-25 by the operator; I0130 J004.

## J001

- Status: completed
- Size: S, one read-only command over a record format that another tool already reads
- Objective: One command shows what a recorded agent run spent on calls that gave nothing
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Given one or more record directories of `isswf dispatch`, the command reports for each run its tool calls, the failed ones grouped by kind and cause (guard refusal, denied permission, result over a limit, command failure), repeated identical reads and commands, and the tokens the run reported.
- It lists the runs with the most waste first. It starts no model, uses no network and changes nothing.
- The output names tools, causes and counts, and never the text of a command, a file or a result.
- It reads runs of Claude Code and Pi. A missing, damaged or oversized record gives a named result for that run and does not stop the others.
- It works for a project of another kind, with a test there.
- The guides in both languages describe it.

### Evidence

- V002 pass at db0c9cbd, job tier stamp at cb33421c
- merge risk: low (V002)

## J002

- Status: completed
- Size: S, one procedure and its template
- Objective: A retrospective uses the measured waste, and its changes to a skill keep the skill short
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The retrospective procedure runs the command of J001 over the runs of the initiative that still have their records, and says so when there are none. The template has a place for the result.
- A proposal that changes a skill, a profile or a guide says what it replaces or removes. A proposal that only adds text says why nothing can go.
- The guides in both languages agree with the procedure.

### Evidence

- Review V002 passed at 55665bf35a101cb4225dcb6df19a25a21fa83b13 after the corrections of V001; job tier stamp at 3b1b656970992048971c1eb9226cc0ff68cf080b
- merge risk: medium (V002)

## J003

- Status: completed
- Size: S, one state rule and the three places that show it
- Objective: A coordinator that waits for background work shows as running, not as finished
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A Claude Code run whose process is alive and whose stream already holds a `result` event shows as running in `status`, in the Claude Code pane and in the Pi widget. A view that cannot check the process says what it knows and does not call the run finished.
- When the process ends, the run shows as finished or failed, as today.
- The questions that a run left for the operator stay visible, and the limit on sessions counts the same runs as today.
- It works for a project of another kind, on Linux and Windows, with tests.
- The guides in both languages agree with it.

### Evidence

- Reviews V001 and V002 pass; merge risk: medium (V002)
- Pull request #119 merged as dbd13da9d1b20ef610ef75c214a874d491cbfdee, with CI green at d69f2addc916ea27a3a3d0b59b9bfa5f572bb197 (run 51767269833)
- Close verification at dbd13da9d1b20ef610ef75c214a874d491cbfdee: 94 of 94 checks passed
- The operator accepted the director pane on 2026-12-25

## J004

- Status: completed
- Size: S, one test script split in two
- Objective: The Bun release test no longer fails its time limit when the machine is loaded
- Depends on: None
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The checks of the migration from the old release run in a test script of their own. Together the two scripts check everything that the one checks today.
- Each script stays well under 80 % of its time limit when it runs alone, with the measured times recorded.
- Both scripts have their entry in the verification file, the budgets file and CI, on the platforms where the one runs today.
- No time limit or budget rule is relaxed.

### Evidence

- Reviews V001 and V002 pass; job tier passed with its stamp at 25556898b27ecf60c30ba00ad3d3e46b58c77297
- merge risk: medium (V002)

## J005

- Status: completed
- Size: S, two small fixes to development and report tools
- Objective: The methodology report blames no resource for a sentence about another one, and a budget edit measures only the scripts it changes
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The methodology report counts a resource as missing only when a sentence of the attempt says so of that resource. For I0128 it reports no missing resource.
- When only the budgets file changed, the budget check measures the scripts whose entry is new or different. It still measures every script when it cannot compare, or when something that moves every count changed.
- The initiative check on Linux and CI still apply every budget, and the guides in both languages say so.

### Evidence

- Review V001 pass; job tier passed with its stamp at fd843adc181d3fceaf2481a0bf287b3d3cf6dcf0
- merge risk: low (V001)

## J006

- Status: completed
- Size: S, one rule that labels a recorded run
- Objective: A run without a job is not shown under the job that its task text happens to cite
- Depends on: J005
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A dispatch whose task assigns a job's brief is recorded under that initiative and job, as today, with `/` and `\` paths.
- A dispatch whose task only cites records of other jobs is recorded with no initiative and no job, and the views show it without them.
- It works for a project of another kind, with a test there, on Linux and Windows.
- The guides in both languages describe the rule.

### Evidence

- Review V001 pass; job tier passed with its stamp at 7244676a52f7d4cc1ae4156cc4daccc5b4eea30c
- merge risk: low (V001)

## J007

- Status: completed
- Size: S, three fields of a run that the panes already draw
- Objective: The director shows a question only until it is answered, keeps the report of a turn whose actions did not all run, and says why a run failed
- Depends on: None
- Brief: [brief-r2.md](jobs/J007/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A run that a later recorded run continues no longer waits for the operator in the Claude Code pane or in the Pi widget. The newest run of the chain keeps its questions.
- A turn that ended with its report although Claude Code could not check some actions is `finished` with a warning, keeps its result, and `continue` accepts it (issue #118).
- Another error result stays failed, with its recorded text, and its reason does not say `success`. Both panes say the warning in words.
- It works for a project of another kind, with tests.
- The guides in both languages agree with it.

### Evidence

- Review V002 passed at 4fecf7fb after V001 failed; job tier passed at 1455c7b5.
- merge risk: medium (V002)
