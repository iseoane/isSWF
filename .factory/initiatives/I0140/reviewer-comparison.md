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

Pending.
