# I0138: The bound reviewer can search the commit it reviews

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-27: Origin and start of I0138. Issue #132 asks for a list of the tracked paths at the candidate. The coordinator checked it against the 76 run records it cites and confirmed the counts, and found that not being able to search costs more than guessed paths. It proposed a path list (A) and a search (B). The operator asked whether the cost would rise with the context. The coordinator then dropped A, because every review would carry the list and 30 of 49 had no failed read, and proposed only B, with a limit on the results and a measurement. The operator asked whether reviewers could use Codegraph; the coordinator explained that its index describes the working tree and not the candidate, and holds no documents. To the question whether to open one job for B, a `git grep` tied to the reviewed commit, which changes what the reviewer can read and needs an independent review, the operator answered "Ok, atacalo". That starts the initiative up to the merge into `main` on green CI. It does not grant a release.
- Coordinator 2026-12-27: `search` uses the binding of `content`. It reaches the same files, so the binding needs no new namespace and the launch no new limit.
- Coordinator 2026-12-27: a search without a path leaves out the initiative records and says so. In the project of the issue they are 1,424 of 1,727 tracked files and sort first, so they would fill the limit.
- Coordinator 2026-12-27: the effect is measured in a later initiative of similar size and does not hold the close. Baseline, initiatives I0005 to I0009 of the project of the issue, 49 reviews: 97 failed `Read` calls in 19 reviews; 27 `content` calls for absent paths in 5 reviews; 14 reviews that say they could not search; median of 709,513 total tokens and 46 tool calls per review.

## J001

- Status: in-progress
- Size: M, one operation, but it changes the launch and the guards of read-only roles together with the host profiles; three correction cycles
- Objective: A reviewer with bound evidence finds a text or a file name in the exact commit it reviews, at a bounded cost
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Write the failing tests of the operation, then the change.

### Acceptance

- The reviewer searches a fixed text at the base or the candidate and gets the lines and the file names that hold it, on Claude Code, Pi, Codex and OpenCode.
- The answer has a fixed maximum size and says what it left out; a failed search never looks like a search without results.
- The answer depends only on the bound commit.
- The methodology tells the reviewer to search before guessing a path, and the guides describe the tool in both languages.
- A live bound Claude review calls the tool and gets an answer.
