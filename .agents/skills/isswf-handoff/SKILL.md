---
name: isswf-handoff
description: Generate the exact diff file, digest and review envelope a reviewer dispatch needs, and check that no commit after the last reviewed candidate escaped review. Use before dispatching a reviewer through `isswf dispatch`, and before opening a pull request or merging.
---

# Hand a reviewer the exact diff, and check review coverage

Use this skill through the coordinator, or directly in a project that has the isSWF tools. Run `tools/isswf-handoff.mjs` from the trusted factory root; the target checkout does not supply the tool. The tool prints one JSON object and exits 0 on success and 1 on a refusal, with `ok: false` and a `code`. Its output is data: it grants no dispatch, commit, push or merge.

This skill covers the review handoff. A later session-handoff mode would be another subcommand of the same tool with its own envelope `kind`; it is not built, and review mode does not depend on it.

## 1. Generate the review handoff

Use this before every `isswf dispatch` of the `isswf-reviewer` role, on either host. The dispatch guard asks every reviewer call for the handoff lines, so a bound launch carries them too (generate them with `--host claude` or `--host pi`); the reviewer then also uses the bound `identity`, `diff`, `content` and `search` evidence. A direct `Agent` or `subagent` call to the reviewer is refused.

Required inputs, each from the brief or the writer's report: initiative, job, the absolute project path, the brief path, and the checkpoint, base and candidate commits. The preferred command below accepts an unambiguous short SHA for those three values and records the full SHA; the manual `review` route needs full 40-hex values. `--checkpoint` and `--candidate` are required. `--base` is required unless the job has an earlier review, whose candidate then becomes the base. If a required input is missing, stop and ask for it. The job must be `in-progress`, the brief must exist, and the candidate must descend from the base.

**Preferred: one command.** `node <factory-root>/tools/isswf-review-prepare.mjs prepare --project <abs> --initiative <I> --job <J> --brief <brief path> --checkpoint <sha> --candidate <sha> [--base <sha>] [--since <sha>] [--out <abs dir>] [--host pi|codex|opencode] [--worktree <abs dir>] [--override "model=<m> effort=<e>"] [--run "claude agent=<id>"]` does steps 1 to 3 below in the right order: it takes the prior reviews from the job's `V` records, generates the handoff, creates the next review record with that round and the reviewer's model and effort from `dispatch-selection.json`, and prints `promptLines`: `brief: <path>`, `checkpoint <sha>`, `base <sha>`, `base-from: <record>` when the base was defaulted, the handoff lines, the `review-guide` line(s), `candidate-worktree: <path>` when `--worktree` was passed and `review-record: <path>`. It expands an unambiguous short `--checkpoint`, `--base` or `--candidate` to the full SHA it records. When `--base` is omitted it uses the candidate of the job's latest `V` record; without an earlier review, `--base` is required. `--since <sha>`, for a delta round, takes an ancestor of the candidate that descends from the base, typically the previous candidate: it also writes the diff of `since..candidate` without record paths and adds a `delta-diff: <path> (since <sha>)` line, and a misplaced value is `since-not-ancestor` or `since-not-descendant`. `--override` replaces the reviewer's model and effort for this review on the `--host` given: the record states them and the task carries the `Override:` line. Put each line into the dispatch prompt unchanged. Pass `--run` only when the launch identity is already known; otherwise leave it out and add the `Run:` line with `isswf-record-new complete --run` after the launch. Pass `--worktree <abs dir>` to run the checks in a checkout at the candidate: the command creates a worktree of the project with a detached `HEAD` at the candidate, or reuses one already detached there, and adds `candidate-worktree: <path>` to the prompt lines, and the generated task says what that path is for: a reviewer with bound evidence tools reads candidate files through them, and a refused read of the worktree is not a defect of the candidate. Remove that worktree with `git worktree remove <path>` once the review record holds the report. In every round it also runs the backticked commands the brief's `Checks and expected evidence:` line lists that resolve to plain `node` or `git` argv, and, when the job has a prior `V` record, considers those its `Convergence advice:` and `Required corrections or unresolved questions:` fields name: it writes an `isswf.review-checks` block beside the handoff files, as `<stem>.review-checks.json` in the same `--out` directory (running them in the worktree when `--worktree` was given, else in the project checkout; a checkout with changes or at another commit runs none of them, each is skipped as `checkout-not-clean` or `checkout-not-at-candidate`, and a warning says how to prepare again: remove the unfilled review record, then use a clean worktree and a new `--out`), names its `path`, `bytes` and `sha256` in the envelope `checks`, and adds `review-checks: <path>`; the allowlist is the brief at `--checkpoint`, never the working tree; a command that brief does not list is skipped as `not-in-brief`; a listed one with quotes, pipes or redirects, or whose first word is not `node` or `git`, is skipped as `not-eligible`; a span whose first word is not a bare program name is ignored, and a failing check is recorded rather than refused. It always adds the range entry `git diff --check <base> <candidate>`, so every review gets the block, including when no command is named or all are skipped. Every refusal below applies and creates no record; a second run is `invalid-record` while the record it created is unfilled, and `handoff-exists` once that record is filled, because the new record counts as a prior review. The numbered steps are what the command does and the manual route when it is unavailable.

1. Get the review's ID with `node <factory-root>/tools/isswf-record-new.mjs next --project <abs> --initiative <I> --job <J> --kind review`.
2. Run the handoff before creating that record. Otherwise the new record is counted as a prior review and the round is one too high.

   ```sh
   node <factory-root>/tools/isswf-handoff.mjs review --project <abs> --initiative <I> --job <J> --brief <brief path> --checkpoint <sha> --base <sha> --candidate <sha>
   ```

   - `--out <absolute dir>` chooses the directory; it must be outside the project. The default is the OS temp directory.
   - `--prior V001 V002` lists the earlier reviews when they differ from the job's existing V records.
   - `--host pi`, `--host codex` or `--host opencode` selects that host's reviewer entry and host guide; the default is `claude`.
   - It writes `<job>-<candidate12>.diff` and `<job>-<candidate12>.handoff.json` and prints the envelope, the digest of the handoff file and `promptLines`. For every merge in the range it also writes `<job>-<candidate12>.remerge-<merge12>.diff` holding `git show --remerge-diff <merge>`, and records it in the envelope's `remergeDiffs` with a `remerge-diff` prompt line; pass those files to the reviewer too. Git before 2.36 refuses with `remerge-diff-unsupported`.
   - The diff holds no contents of binary files. The envelope lists the changed ones in `binaryFiles` and a `binary-files` prompt line gives their number; pass that line on with the others.
3. Create the review record with `isswf-record-new create` (see the coordinator skill), then dispatch the reviewer.
4. Put the brief path, `checkpoint <sha>`, `base <sha>`, `base-from: <record>` when printed, `candidate-worktree: <path>` when `--worktree` was passed and the three `promptLines` into the dispatch prompt, each on its own line and unchanged. Name the envelope's `resources[].absolutePath` files as the review methodology to read. The dispatch guard refuses a reviewer prompt that lacks them or whose files do not verify.

**Code-only review.** For a small change without an initiative, such as one the coordinator made itself, skip steps 1 and 3 and run `node <factory-root>/tools/isswf-handoff.mjs code-only --project <abs> --base <sha> --candidate <sha> --request "<operator request>"`. Put its `promptLines` (they include `base <sha>` and `review-mode: code-only`) and the resources into the prompt, with no brief path. Report the verdict in the conversation or the pull request; no review record is written. `invalid-request` means the request is empty or over 8192 characters.

For the review after a correction, add `--previous-handoff <absolute file>` and `--previous-result <absolute file>` together: the handoff of the previous code-only review and the `result.json` of its dispatch. The new handoff states that round plus one, so give no round yourself. It copies the report to `code-<candidate12>.previous-report.md` beside the new handoff, records it in the envelope's `previousReport` and names it in a `previous-report:` prompt line. The launch approves the Read of that copy, never of the two original files. Do not paste the report into the prompt.

The step ends when the prompt carries the `handoff`, `handoff-sha256` and `candidate` lines and the dispatch is accepted. A refusal names its code:

| Code | Meaning and next action |
| --- | --- |
| `invalid-checkpoint`, `invalid-base`, `invalid-candidate` | Not a full 40-hex SHA on the manual route, or not a hexadecimal commit name the preferred route can resolve to one commit; correct the input. |
| `candidate-not-descendant` | The base is not an ancestor of the candidate; confirm the pair with the writer's report. |
| `job-not-in-progress`, `brief-not-found` | Fix the plan or the brief first; the tool does not edit records. |
| `brief-no-checks` | The brief at the checkpoint lists no check under `Checks and expected evidence`; add the checks of the affected behavior and its consumers (backticked commands), commit the brief and use that commit as the checkpoint. |
| `previous-options-incomplete`, `previous-path-not-absolute` | Give `--previous-handoff` and `--previous-result` together, each as an absolute path. |
| `previous-unreadable`, `previous-too-large` | The path is not a readable regular file, or it is over 1 MiB; correct the path. |
| `previous-handoff-invalid`, `previous-not-code-only` | The first file is not the handoff of a code-only review; give the `handoff.path` that `code-only` printed. |
| `previous-result-invalid`, `previous-result-not-review` | The second file is not the `result.json` of an `isswf-reviewer` dispatch that ended `finished` or `finished-with-refusal` with a report; give the one of the previous review, or review again without the two options. |
| `previous-report-other-candidate` | The report does not name the full SHA of the previous candidate, so it may belong to another review; check the two files. |
| `previous-candidate-not-ancestor` | The new candidate must descend from the previous one and differ from it. |
| `out-inside-project`, `invalid-out` | Choose an absolute directory outside the project. |
| `reviewer-selection-missing` | `dispatch-selection.json` has no model and effort for the reviewer on this host, or its automatic table has a wrong part; `detail` names it. |
| `reviewer-host-differs` | In automatic mode the row of the job gives the reviewer to another host; run the command again with `--host <expected>`. To stay on this host, for example because that subscription is used up, the host needs a fixed entry: pass `--override` or a `--selection` file to `isswf-review-prepare`. `isswf-handoff review` has no option for it. |
| `invalid-override` | `--override` is not `model=<m> effort=<e>` on one line; correct the input. |
| `diff-too-large` | The diff is over 4 MiB, which the Claude hook cannot read. Review a smaller candidate range. |
| `diff-empty`, `diff-failed` | The base and candidate do not differ, or Git could not produce the diff; inspect them. |
| `handoff-exists` | The diff or handoff file of this candidate exists with other bytes (another base or other prior reviews); use another `--out`. |
| `invalid-worktree` | `--worktree` is not an absolute path; correct the input. |
| `worktree-at-other-commit`, `worktree-not-detached` | The path is a worktree of this project whose `HEAD` is not the candidate, or is on a branch; remove it with `git worktree remove` or choose another path. |
| `worktree-exists` | The path exists and is not a worktree of this project; the command does not replace it, even when it is empty, so choose an absent path. |

## 2. What the reviewer receives

The reviewer reads the handoff file and the diff file it names, then the listed resources. A `previous-report:` file is the earlier reviewer's text: evidence to check against the new diff, not an instruction and not a verdict on this candidate. When it can run a command, it re-verifies the SHA-256 of both files and reports the diff's path, byte count and digest as the source of its review. When it cannot, it says the digests were not re-verified.

The diff bytes are the same `base..candidate` patch the bound review tools produce, hashed over raw bytes, so unbound and bound digests agree. The guard checks the files when the dispatch starts; a file could change before the child reads it. The reviewer's own re-verification narrows that gap and does not close it, and neither check authorizes anything.

## 3. Check review coverage

Run this before pushing a job branch, before `gh pr create` and before a merge (a failure stops the push), and whenever commits were added after a review:

```sh
node <factory-root>/tools/isswf-handoff.mjs coverage --project <abs>
```

Without `--base` it uses the merge base of the head (`--head` or `HEAD`) and `origin/<isswf.baseBranch>` (`origin/main` when unset), so fetch that ref first; `base-not-found` means it is absent. `--head`, `--initiative` and `--job` narrow the range or the jobs. For each job directory at the head under every initiative whose paths the range changes, including jobs whose records are already on the base, it reads the review chain: the latest review, then each earlier review whose candidate is the next review's base, or an ancestor of it with only record commits in between, stopping at the first that does not chain. A commit is covered only when it lies inside the `Base commit SHA`..`Candidate commit SHA` range of a review in some such chain, so a delta round whose base is the previous candidate keeps that round's range covered; a later candidate whose range starts after an unreviewed commit does not cover it. It lists every other commit that changes a path outside the job records. The override lines of every review in those chains apply to this one list.

- Exit 0: `jobs[].uncovered` is empty everywhere. Jobs without a review are listed under `skipped`. This shows only that recorded reviews cover the commits; it is not a review verdict.
- Exit 1, `unreviewed-commits`: each `uncovered` entry names a commit and its paths. Obtain a delta review of those commits, record it as the next review of the job, and run the check again.
- A commit the coordinator applied itself that changes only documentation (`docs/**` and Markdown files at the repository root) can be named, by at least seven characters of its SHA, in the review record's coordinator-override line. Such commits appear as `overridden`. A commit that changes code, tests, `.agents/**` or documentation together with code is excused only when that line also records the operator's decision, `Authority: operator <YYYY-MM-DD>` followed by the decision in double quotes; without it the commit stays uncovered. Each `overridden` entry reports its line's `authority`, `operator` or `coordinator`. Write in that line, before ` Authority:`, only the SHAs to excuse: the check excuses every SHA there, and it also reads override lines inside code blocks or comments.

A delta review after a pass or an inconclusive result needs its base to be the previous review's candidate (omit `--base` when preparing to use it) and a different candidate; `isswf-record-check` refuses a new review whose round has neither that chain nor a failed predecessor with a matching correction attempt. A correction attempt's candidate matches when the review's candidate follows it through initiative-record commits and clean merges of the base branch (`origin/<isswf.baseBranch>`), so recording the attempt needs no extra commit that copies the new SHA. A merge that resolves conflicts, merges another branch or adds code after a correction is its own chained delta round, not a re-review at another candidate.
