# Two reviewers on the same job

Rules written on 2026-12-28, before the first report. The job is J002, written by `opus` medium.

## Rules

1. In each round `opus` medium and `sonnet` medium review the same candidate with the same task and handoff. The task of `sonnet` differs only in its `Override:` line. Neither sees the report of the other in that round.
2. The report of `opus` is the review of record. A real defect that only `sonnet` finds is corrected too, and the next review of record is told about it.
3. The coordinator checks each finding in the code or by running it, and marks it real or false. A finding is material when it breaks the acceptance or the project's rules in a use that can happen.
4. For each reviewer the result gives: real findings, material ones, those that only the other found, false ones, the verdict, the cost, the tokens and the time.
5. The rounds stop when both pass, or when the budget of the brief ends.
6. From the second round on, the candidate holds corrections of both reviewers, so only the first round compares them on equal terms.

## What it can say

It is one job. If `sonnet` misses a material defect that `opus` finds, it is not proposed as a reviewer. If it finds the same or more, the result proposes the exam of I0133 with its eight known defects, and changes nothing by itself.

## Result

### Round 1, candidate 2ee4f962f2cda2ba409aa20fccc698fe9aba62b8

| | `opus` medium | `sonnet` medium |
| --- | --- | --- |
| Verdict | pass | pass |
| Real findings | 4 | 4 |
| Material findings | 0 | 0 |
| Only this one found it | 2 | 2 |
| False findings | 0 | 0 |
| Cost | 3.10 USD | 1.68 USD |
| Tokens | 988,002 | 2,935,802 |
| Time | 2 min 27 s | 3 min 7 s |

The coordinator checked each finding in the code or the guides. All are real and minor.

- **Both:** the setup does not write the mode after a choice of fixed models; the refusal for a wrong host names options that the review commands do not have.
- **Only `opus`:** a brief that is absent at the checkpoint stops the manual handoff with a raw code; the review preparation and the launch can read different selection files. The second one is older than this job.
- **Only `sonnet`:** the Codex and OpenCode paragraphs of the dispatch guide are false in automatic mode; one sentence of the guards guide reads as if a refusal belonged to automatic mode only.

`opus` found the two that are in code, by following it outside the diff. `sonnet` found the two that are in guides. No material defect was there to find, as far as both reports and the coordinator's reading of the code show, so this round does not tell which one misses less.
