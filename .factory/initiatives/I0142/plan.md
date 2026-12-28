# I0142: Three fixes of the retrospective of I0139 and I0140

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-28: P1, P2 and P3 of `.factory/retrospectives/2026-12-28-i0139-i0140.md` in one small job. The operator answered "Ok a todas" to the message that proposed them, to discard P4, and to take I0141 and this job to `main` with green CI and without a release, I0141 first. That starts J001 once I0141 closes.

- 2026-12-28: the size of P3. The retrospective named two tests that declare Windows and that no Windows job runs. Of the 94 rows that declare `win32`, about 47 tests are in that state. The coordinator asked whether to run them all on Windows in CI, in separate parallel jobs and after measuring their time, or to add the two and list the rest as known gaps. It recommended the first and said that real Windows failures would come to the operator before the job grows. The operator answered: "A".
- Coordinator 2026-12-28: the first run of the 47 tests on Windows (run 52290626623). 45 passed and 2 failed, in four jobs of 73 to 528 seconds. `isswf-trace-reads` put a Windows path in JSON without escaping it, a fault of the test. `isswf-command-guard` showed a gap of a tool, written below as P1. The test now quotes the path, the tool does not change here, and the operator decides on P1.
- 2026-12-28: P1. The coordinator asked: A, correct it inside I0142 as a second small job with its test and its review; B, write it in Future Actions; C, discard it. It recommended A. The operator answered: "A". That starts J002, and one pull request takes both jobs to `main`.
- Coordinator 2026-12-28: J002 was merged into `initiative/I0142` before the coordinator read the result of its CI run (52302347073), which failed in `isswf-director-mailbox`. The merge command ran in the same call that printed the result. J002 does not touch that test or its tool, and its own tests passed on Windows, so the merge stays; J002 is not closed, and nothing reaches `main` without green CI on the exact head.
- 2026-12-28: P2 and P3. For each one the coordinator asked: A, correct it inside I0142; B, write it in Future Actions; C, discard it. It recommended A for both, as two more small jobs, one after the other, in the same pull request and without a release. The operator answered: "A aunquje ya van varias veces que sale esto o me equivoco?". That starts J003 (P3) and J004 (P2).
- Coordinator 2026-12-28: the question of the operator, answered from the Git history. For the guard, yes: P1, the corrections of its review and P2 have one cause, that the reader of `gh` commands assumes Bash. J004 corrects that cause and not one more form: it reads an ambiguous command both ways, as the reader of `git` commands does. The tool name of the host is not enough, because Codex always reports `Bash` and the OpenCode hook passes only the command. For the mailbox, no earlier case was found. J003 goes first, so that its fault cannot turn the Windows run of J004 red.
- Operator 2026-12-28: retrospective accepted. The operator answered "Ok" to one short retrospective of I0141 and I0142: `.factory/retrospectives/2026-12-28-i0141-i0142.md`.

## Proposals

- P1: on Windows, a `cd C:\repo` without quotes before `gh pr create` or `gh pr merge` leaves the guards without the directory, although they read it for `git push`. The integration gate then does not check that `gh pr create`, and a worker that is in another repository is refused. In PowerShell that path is valid. The change is in the reader of `gh` commands of `tools/isswf-integration-gate-core.mjs`. Accepted 2026-12-28 by the operator; I0142 J002.
- P2: in PowerShell, `cd "C:\my repo\"; gh pr create`, with quotes and a final backslash, hides the `gh pr create` from the guards, because the reader of `gh` commands takes `\"` as an escaped quote. The reader of `git push` handles that form. The review of J002 found it (F4 of V001); it was there before. The same happens with a path without quotes that ends in a backslash before an operator in a command that is not a `cd`, such as `mkdir C:\tmp\; gh pr create` (F5 of V002). Accepted 2026-12-28 by the operator; I0142 J004.
- P3: on Windows, two hooks of a director run at the same time can both hand over the same operator message. `isswf-director-mailbox` failed once for that reason (run 52302347073) and passed in run 52293654703, so the Windows CI can fail at random. Probable cause, not yet proven on Windows: `claimMessages` in `tools/isswf-director-mailbox-core.mjs` claims a message by renaming the file, and there two renames of the same file to the same name can both succeed. A claim by creating a file that must not exist would let only one win. Accepted 2026-12-28 by the operator; I0142 J003.

## Before the start

- 2026-12-28 asked: run every test that declares Windows in the Windows CI, or only the two of the retrospective with a list of the rest? Answer: "A"
- 2026-12-28 assumed: more minutes of CI are acceptable, because the repository is public, but no job goes over its limit of 15 minutes.
- 2026-12-28 assumed: a test that fails on Windows because of the test itself is corrected here; a defect of a tool goes to the operator first.
- 2026-12-28 assumed: the new check reads the tests of `tests/`. The rows of the format, dead code, documentation, unrun tests and test budget checks stay as they are, because they read text and not the behavior of a platform.
- 2026-12-28 assumed: the new Windows jobs become required, like the ones that exist.

## J001

- Status: completed
- Size: M (three small changes in tests and one pattern, and about 47 more tests in the Windows CI)
- Objective: The review replay, the record check and the CI coverage test stop giving three wrong or missing signals
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- P1: a RED of the ledger or flow test that fails on an assertion replays as an assertion failure
- P2: a brief that names the command isswf-review-prepare does not need an entry for the skill isswf-review
- P3: a verification row that declares win32 and that no Windows CI job runs is reported, unless a list gives a reason, and the tests in that state today run in the Windows CI in parallel jobs under 15 minutes each

### Evidence

- job tier passed at 9e2818ea; V001 and V002 pass, F1 to F4 fixed; every Windows job passed at db9b4245 (run 52293654703)
- merge risk: high (V002)

## J002

- Status: completed
- Size: M (a small change, but of a guard and of how it reads Windows paths)
- Objective: On Windows the guards know the directory of a `gh pr create` or `gh pr merge` after a `cd C:\repo` without quotes
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- After `cd C:\repo` without quotes, the integration gate checks a `gh pr create` in that directory, as it does with quotes
- A worker that changes to another repository in that form is not refused, and one that changes to its own checkout still is
- A backslash that is not in a path with a drive letter leaves the directory unresolved, as today

### Evidence

- job tier passed at a6bdd1ac; V001 and V002 pass; isswf-command-guard and the gate tests passed on Windows at 96791848 (run 52302347073), which failed only in isswf-director-mailbox, the defect of J003
- merge risk: medium (V002)

## J003

- Status: completed
- Size: S
- Objective: On Windows, two hooks of a director run at the same time hand over an operator message only once
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Of two deliveries at the same time, only one gets each message, over several hundred messages, on Linux and on Windows
- The Windows run also counts how often the claim by renaming hands a message over twice, so the cause is shown or stays reported as not proven
- A message whose claimed file cannot be removed is not handed over again and does not count as waiting

### Evidence

- job tier passed at 1662a7a2; V001 and V002 pass, F1 and F2 fixed; every CI job passed at 9a3dfd39 (run 52361318043), where on Windows 399 of 400 pairs of renames both succeeded, which proves the cause, and 400 of 400 messages were handed over once
- merge risk: medium (V002)

## J004

- Status: completed
- Size: M (a small change, but of a guard and of how it reads PowerShell commands)
- Objective: The guards see a `gh pr create` or `gh pr merge` that Bash would hide after a backslash and PowerShell runs
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- After `cd "C:\my repo\";` and after `mkdir C:\tmp\;` the guards see the `gh pr create`, with every separator of commands
- A command that both readings see counts once, with the body that Bash reads
- What J002 reads does not change, on Linux nothing changes, and a relative path with a backslash stays unresolved

### Evidence

- job tier passed at 990e1fb2; V001 to V003 pass, F1 and F3 to F5 fixed; every CI job passed at 1a75b6d4 (run 52366545594), Windows included
- pull request #139 merged at 5ddc5480 with every check green at 688055ec (run 52369980816)
- merge risk: medium (V003)
