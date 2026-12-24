# Retrospective

## Review identity

- Trigger: operator request, 2026-12-24 ("tras la release haz retro")
- Initiative or session label: work outside an initiative: release procedure (PR #108), issue #105 (PR #109), release v1.14.1 (PR #110), director pane and issue #111 (PR #112)
- Analyst: `coordinator`. The work has no initiative or brief to hand to a researcher, and the interval is four small pull requests of one day.
- Reviewed interval, from the previous retrospective when applicable: 2026-12-24, from the v1.14.0 release. Previous retrospective: `2026-12-22-i0125.md`. The operator declined a retrospective of I0126 and of I0127, so their records are read here only for the open effect checks and to count a repeated friction.
- Grant and authorized project: operator request; isSWF repository records and this work's run directories only
- Retrospective status: complete
- If pending, reason: none

## Evidence reviewed

| Source | Revision or time | What it supports |
| --- | --- | --- |
| Git history v1.14.0..v1.14.1 and the branch of PR #112 | f5197467, f95dc481 | delivered changes and corrections |
| Reviewer results for #105 | dispatches f0029f80-57bf-47fb-ab3e-55cc23768292, ee293afd-805f-4b45-b58e-6bd8b536bb0a, dd864703-84cc-4dbc-a8da-67305e875951 | findings, costs, refused reads |
| Reviewer results for the pane | dispatches e21c3988-8a5f-479e-9a97-25a1811f4e18, 12bfc458-1fc3-4232-8d54-8458474357ec | findings, costs, refused reads |
| Local job-tier results for the pane | 93d40c48, f95dc481 | the failed and the passed tier |
| Quality run 51562379410 | f5197467 | release build, time shares of the review-preparation tests |
| I0126 and I0127 review records, attempts and `ci-misses.md` | f5197467 | open effect checks, repeated friction |
| `tools/isswf-handoff.mjs`, `tools/git-evidence.mjs` | f5197467 | the current behavior the proposals would change |

## Work and outcomes

- PR #108: the release procedure covers the changelog and the `codex-acp` pin. Merged.
- PR #109, issue #105: an attempt record still in progress no longer blocks a code commit or the job stamp. Three review rounds; the third passed. Merged.
- PR #110, release v1.14.1: published with its four assets; checksums of a fresh download match.
- PR #112, issue #111: the director pane shows project cards with the live agents first, including a live coordinator, and `forget` removes a project from the inventory. Round 1 failed with one blocking finding, round 2 passed, and the job tier passed at f95dc481. CI passed on both systems at that commit.

## Findings

| Finding | Evidence | Impact | Fact, inference, or unknown |
| --- | --- | --- | --- |
| **F1. A re-review without a job cannot read the previous report.** | In the three re-reviews (#105 rounds 2 and 3, pane round 2) the read of the previous `result.json` was refused. The reviewers said they judged the findings from the coordinator's summary. `codeReviewHandoff` in `tools/isswf-handoff.mjs` always writes `round: 1` and `priorReviews: []`, and approves no earlier report. | The author of the correction also summarizes the finding it corrects, so the re-review is less independent. | Fact: the refusals and the code. Inference: the effect on independence; no wrong verdict was found. |
| **F2. Bound reviewers cannot read an unchanged file through the evidence tool.** | `content-path-not-allowed` appears in 11 of the 37 review records of I0127, in #105 round 3 and in pane round 2. `content` in `tools/git-evidence.mjs` serves only the listed paths. In #105 round 3 and pane round 2 the reviewer read the file from a worktree instead and said it could not prove that it matched the candidate. | Weaker evidence about callers and dependencies, and a limit repeated in many reports. | Fact. |
| **F3. The first correction of #105 fixed the reported forms, not the whole class.** | Round 1 found `git add` forms whose paths the text does not show. Round 2 found the same class again: a visible path beside a hidden one. | One more correction and one more review ($0.94). | Fact. |
| **F4. The pane's process budget failure appeared only in the job tier.** | `tests/isswf-projects.mjs` started 60 processes against a budget of 50. The focused test run does not measure this. | One failed tier. Fixed by starting fewer processes, not by raising the budget. | Fact. |
| **F5. The operator found that the pane left out the live coordinator.** | Operator message of 2026-12-24, with a screenshot, before the review. | One extension of the change before it was reviewed. | Fact. |

Review cost, as reported: $6.64 for #105 in three rounds, $2.82 for the pane in two.

## Misses

- None recorded in this interval. CI passed the first time on PR #108, #109, #110 and #112, and no revert or later fix of a reviewed path was found. F5 came before the review and the merge, so it is not a miss.

## Open effect checks

- Proposal and source retrospective: P1 of `2026-12-22-i0125.md` (review tasks list the `gate-tamper` tokens), delivered in I0126.
- Effect check: in the next initiative, every review task of a flagged job lists the tokens, and no review round, integration refusal or operator approval is spent on a missing one.
- Result now (with evidence): the I0127 reviews name the tokens of their flagged jobs, and I found no `gate-tamper-flagged` refusal or extra round for a missing one. I did not open every review task.
- Status: helped.

- Proposal and source retrospective: P2 of `2026-12-22-i0125.md` (warning before a tier on a dirty tree), delivered in I0126.
- Effect check: the warning is printed before the first check, and the next initiative records no rerun caused only by a dirty tree.
- Result now (with evidence): the I0127 records show no such rerun.
- Status: helped.

- Proposal and source retrospective: P1 of `2026-12-22-i0122-i0111.md` (split the review-preparation test).
- Effect check: each part stays at or under 60 % in `check-quality`'s report, and the next 3 initiatives have no tier or close failure on this budget.
- Result now (with evidence): the report in Quality run 51562379410 gives 39 % and 32 %. I0124, I0125 and I0126 show no failure on this time budget.
- Status: helped.

- Proposal and source retrospective: P1 of `2026-12-21-i0121.md` (replay uses the locked install).
- Effect check: the next initiative that changes a lock has replays that classify `assertion-failure` then `passed`, with no `deps-lock-differs`.
- Result now (with evidence): I0127 J003 changed two lockfiles. Its V001 reports that RED 160127ec failed on its assertion and GREEN 908db7a1 passed. No I0127 record mentions `deps-lock-differs`.
- Status: helped.

- Proposal and source retrospective: R3 of `2026-12-20-i0117-i0114.md`, reopened by `2026-12-21-i0121.md`.
- Effect check: a later replay runs without `ENOENT` and without `deps-lock-differs`.
- Result now (with evidence): the same J003 replay. The `ENOENT` in I0127 J004 V001 came from the test's own setup at its RED commit, not from the replay tool.
- Status: helped.

- Proposal and source retrospective: P2 of `2026-12-21-i0120.md`, delivered as I0121 J006.
- Effect check: the next checks blocks show a stamp state and no `not-eligible` job-tier row.
- Result now (with evidence): none of the 37 checks files saved since 2026-12-23 contains `not-eligible`. None contains a stamp state either; where that state is shown was not checked.
- Status: open (evidence missing for the stamp state).

## Methodology usage

- `isswf-misses methodology` was not used for this work: it reads the briefs of an initiative, and this work has none.

## Improvement proposals

| ID | Proposal and destination | Evidence and impact, including the `isswf-misses ledger` count that justifies it | Existing source or duplicate check | Structural fix considered first | Effect check | Coordinator decision | Operator decision | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Let `isswf-handoff code-only` take the previous review result. It copies the report beside the handoff with its digest, sets the round, and the launch approves the read of that copy. Destination: `tools/isswf-handoff.mjs` and the handoff file list in `tools/isswf-dispatch-core.mjs`, with tests and guides. | F1: three of three re-reviews. Ledger misses: 0; this is friction. | Reviews of a job already carry the round and the names of earlier reviews. No earlier retrospective read for this record proposes it for `code-only`. | This is the structural fix. Pasting the report into the task depends on memory and on the 16 KiB task limit. | The next `code-only` re-review states the right round and reports no refused read of the previous report. | adopt: it happened every time. | accepted 2026-12-24 (I0128 J002) | New grant; it changes which reads a reviewer launch approves. |
| P2 | Let the bound `content` tool serve any regular file tracked at the bound base or candidate, instead of only the listed paths. The commits, the size limits and the read-only access stay as they are. Destination: `tools/git-evidence.mjs` and `.agents/hosts/bound-review-evidence.md`, with tests. | F2: 11 of 37 review records in I0127 and two of this work's reviews. Ledger misses: 0; this is friction. | The same friction is F5 of `2026-12-19-i0108.md`, F8 of `2026-12-20-i0117-i0114.md` and F8 of `2026-12-22-i0122-i0111.md`. P3 of that last record added the files the impact map names, and it helped for those. These refusals are for other files. No earlier proposal is this one. | This is the structural fix. Adding the handoff's consumers list would not be enough: the file refused in pane round 2 is not in that list. | The next initiative's reviews report no `content-path-not-allowed` for a file tracked at the candidate. | adopt: it is frequent, and the reviewers already work around it with weaker evidence. | accepted 2026-12-24, with its security review (I0128 J003) | New grant; it widens an access boundary and needs a security review. |

Considered and not proposed:

- **F3:** one occurrence, and the next review round caught it.
- **F4:** the job tier is the control for this, and it worked.
- **F5:** one occurrence. Showing pane work to the operator before closing it is already the practice, and it is what found this.

- Actual tracker issue created or updated: no.
- Policy, `AGENTS.md`, or skill edited: no.

## Session-close safety

- Active work left untouched: I0115 is open and not started; it needs a Windows host.
- Pinned briefs and inputs left unchanged: yes.
- Last known states and evidence; unknown states remain unknown: as above.

## Limits and next action

- Missing or inaccessible evidence: the coordinator did this work and also analyzes it. The refused reads are taken from the reviewers' reports, not from their streams. The I0126 and I0127 records were searched, not read in full.
- Analysis failure, if any: none.
- Delivery impact: none.
- Proposed next action and whether it needs a new grant: none. The operator accepted P1 and P2 on 2026-12-24 and started them in I0128.
