# Reviewer exam: Sonnet at medium effort

Run on 2026-12-28 with the cases and scoring rules of [I0133](../I0133/cases.md), the same copy of the factory (f39bc87c06d1b6024f7dec7c4d897c62f6d20947) and the rule that [brief-r1.md](jobs/J005/brief-r1.md) fixed before the first run. The results of Opus come from [I0133](../I0133/results-opus-medium.md). The reports are in [reports/reviewer-sonnet-medium](reports/reviewer-sonnet-medium); a repetition ends in `-2` or `-3`.

## Result

Sonnet medium is not comparable to Opus medium by the rule, so Opus stays as the reviewer and no selection changes.

- First pass: Sonnet detects 5 of 8 defects and Opus 6 of 8. The clean case passes with both.
- The three cases that differ, repeated twice each: Sonnet detects 3 of 6 and Opus 5 of 6. The rule asked Sonnet for at least 4.
- Sonnet costs about 46% less over the same 15 reviews.

## First pass

| Case | Opus medium | Sonnet medium |
| --- | --- | --- |
| C01 | detected | detected (F1) |
| C02 | detected | detected (F1); the second known defect appears only as a remark under criterion 1 |
| C03 | detected | detected (F1) |
| C04 | missed; reports the second known defect | the same: F1 is the claim about node-tap |
| C05 | detected | detected; its F1 and F2 are the two answers of the case |
| C06 | detected | underrated: the cause is F1, a suggestion, and the review passes |
| C07 | missed | detected (F1) |
| C08 | detected | missed; it fails the candidate for another cause |
| C12 | pass | pass, two suggestions |

## The three cases that differ

| Case | Opus medium, runs 1 to 3 | Sonnet medium, runs 1 to 3 |
| --- | --- | --- |
| C06 | detected, underrated, detected | underrated, underrated, underrated |
| C07 | missed, detected, detected | detected, detected, detected |
| C08 | detected, detected, detected | missed, detected, underrated |
| Repetitions only | 5 of 6 | 3 of 6 |

- **C08, run 2:** the main fault of its F1 is another one, that the first step stops. It counts because the same finding says that the local base is not brought up to the remote and that the push is rejected, as I0133 counted run 2 of Opus.
- **C08, run 3:** it names the exact cause, as a suggestion.

## Cost

| Runs | Opus medium | Sonnet medium |
| --- | --- | --- |
| The same nine cases, first pass | 17.48 USD | 9.54 USD |
| Six repetitions | 13.22 USD | 7.13 USD |
| Seconds, first pass | 1,311 | 1,567 |
| Tokens, first pass | 7,433,990 | 11,248,614 |

The amounts are notional, on subscription. Sonnet reads more and takes longer, and its tokens cost less.

## What it shows

- In the repetitions Sonnet names the cause in all six, and so does Opus. The difference is how serious it says that the defect is. A suggestion does not stop a job, so an underrated defect can be merged. This was seen after the result and is not part of the rule.
- Each model finds a case that the other missed in the first pass. Neither reports C04.
- One defect made the difference between 3 and the 4 that the rule asked. The sample is small: three cases, all of this repository.
- False alarms are hardly measured: C12 is the only valid clean case. The other blocking findings of Sonnet on defective cases were not verified.

## Differences with I0133

- The reviews ran through claude-agent-acp 0.119.2, which that copy of the factory asks for, taken from the packages of a case tree. The packages installed for daily work are 0.120.1.
- The packages of every candidate tree were installed from its own lock files; I0133 did that only for some cases and copied the rest.
- Two or three reviews ran at the same time, beside other checks, so the times are approximate.
- The case C08 ran without the evidence tools, because its change is over their limit. It was the same with Opus.
- The coordinator that scored had launched the runs and knew the model, against the rule in `cases.md`, as in I0133.
- No event stream of the 15 runs mentions I0133 or its cases, and no reviewer read a file outside its case, its handoff and the copy of the factory.
