# I0138: The bound reviewer can search the commit it reviews

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-27: Origin and start of I0138. Issue #132 asks for a list of the tracked paths at the candidate. The coordinator checked it against the 76 run records it cites and confirmed the counts, and found that not being able to search costs more than guessed paths. It proposed a path list (A) and a search (B). The operator asked whether the cost would rise with the context. The coordinator then dropped A, because every review would carry the list and 30 of 49 had no failed read, and proposed only B, with a limit on the results and a measurement. The operator asked whether reviewers could use Codegraph; the coordinator explained that its index describes the working tree and not the candidate, and holds no documents. To the question whether to open one job for B, a `git grep` tied to the reviewed commit, which changes what the reviewer can read and needs an independent review, the operator answered "Ok, atacalo". That starts the initiative up to the merge into `main` on green CI. It does not grant a release.
- Coordinator 2026-12-27: `search` uses the binding of `content`. It reaches the same files, so the binding needs no new namespace and the launch no new limit.
- Coordinator 2026-12-27: a search without a path leaves out the initiative records and says so. In the project of the issue they are 1,424 of 1,727 tracked files and sort first, so they would fill the limit.
- Coordinator 2026-12-27: the effect is measured in a later initiative of similar size and does not hold the close. Baseline, initiatives I0005 to I0009 of the project of the issue, 49 reviews: 97 failed `Read` calls in 19 reviews; 27 `content` calls for absent paths in 5 reviews; 14 reviews that say they could not search; median of 709,513 total tokens and 46 tool calls per review.
- 2026-12-27: Issue #133 joins this initiative as J002. The coordinator reproduced it and told the operator that it is a small defect of isSWF, not of one repository. The operator answered "Ok pues después de 132, la 133 porfa". The coordinator said that both reach `main` in one pull request.
- Coordinator 2026-12-27: in a shell file only functions and exported variables are names. Any other assignment gives no name and puts the file in `unnamed`, because a script that sources the file can still use the variable. Keeping the names and searching only shell files was dropped: common words such as `state` match there too.
- Operator 2026-12-27: retrospective skipped at close.

## J001

- Status: completed
- Size: M, one operation, but it changes the launch and the guards of read-only roles together with the host profiles; three correction cycles
- Objective: A reviewer with bound evidence finds a text or a file name in the exact commit it reviews, at a bounded cost
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The reviewer searches a fixed text at the base or the candidate and gets the lines and the file names that hold it, on Claude Code, Pi, Codex and OpenCode.
- The answer has a fixed maximum size and says what it left out; a failed search never looks like a search without results.
- The answer depends only on the bound commit.
- The methodology tells the reviewer to search before guessing a path, and the guides describe the tool in both languages.
- A live bound Claude review calls the tool and gets an answer.

### Evidence

- V002 pass on c28f408a; live bound search status ok; job tier passed at 98cff615
- merge risk: high (V002)

## J002

- Status: completed
- Size: S, one function and its tests; two correction cycles
- Objective: The consumer list of a changed shell script holds only names that another file can use
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The variables of a shell script and the lines of its here-documents no longer fill the consumer list.
- Functions and exported variables of a shell script are still listed.
- A shell file whose other assignments change is named in `unnamed`, so nothing is dropped in silence.
- Other languages give the same names as before.

### Evidence

- Attempts [A001](jobs/J002/A001.md) and [A002](jobs/J002/A002.md); review [V001](jobs/J002/V001.md) failed and [V002](jobs/J002/V002.md) passes after the correction.
- The initiative tier passed at ae282a8b1eb8132dcdfcd51ccb5a672ba5d7d21e (94 of 94).
- Pull request #134 merged as e2c872858e24e6cb9791ef452a0b439087c19af2, with green CI on Linux and Windows at ae282a8b1eb8132dcdfcd51ccb5a672ba5d7d21e. `main` after the merge: [close-verification.json](close-verification.json).
