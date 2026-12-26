# Comparison of the reviewer's references

Run on 2026-12-26 with Opus at medium effort. "Old" is the factory at f39bc87c06d1b6024f7dec7c4d897c62f6d20947, whose review texts equal those of `main` then. "New" adds only the text changes of 46897a87bc2fd5762896f1b0bbf1cb1505302110. The cases and rules are in [cases.md](cases.md), and the reports in [reports/old](reports/old) and [reports/new](reports/new).

## Result

| Runs of the new cases | Old | New |
| --- | --- | --- |
| Eight defects, first run | 6 detected, 2 underrated | 7 detected, 1 underrated |
| D04, two more runs | 0 of 2 detected | 2 of 2 detected |
| All runs with a defect | 6 of 10 detected | 9 of 10 detected |
| False alarms on the four clean cases | 0 | 0 |

The condition of the job is met: the new references find more defects over all the runs of the new cases, and raise no more false alarms.

| Cases that gave the rules | Old at medium effort, I0133 included | New |
| --- | --- | --- |
| C04, a form that is no longer accepted | 0 of 3 detected, 1 underrated | 4 of 4 |
| C06, a stale instruction | 2 of 3, 1 underrated | 2 of 2 |
| C07, a form called handled | 2 of 5 | 1 of 4 |
| C08, a sequence of steps | 3 of 3 | 2 of 2 |

## What each rule did

- **What it no longer accepts:** the clearest gain. The new references report the lost form of C04 as blocking in every run. The rule was written from this case, and the two new cases of this kind, D01 and D02, were already detected with the old ones.
- **Grading a false instruction:** D04 goes from a suggestion in three runs to blocking in three. Two of the three new reports cite the rule as their reason.
- **Steps to the end:** no gain shown. D04 names both refusals with either version, and C08 was already detected.
- **One traced input:** no gain. C07 is still missed in three of four runs, and two of those reports say again that either slash is handled, without the trace that the rule asks for.

## Cost

Over the 12 new cases, one run each, the new references use 12,659,267 tokens against 10,698,950 (18% more), cost 28.59 USD against 25.27 (13% more, notional, on subscription) and take 1,778 seconds against 1,643 (8% more). The 44 reviews cost 95.39 USD notional.

## After the first review of the job

V001 passed and asked for a clearer first rule, so bf26abad29194f4ac7a32087a139d71c7007ebea changes one sentence of the measured text: a lost form is a defect when real input can have it and the objective keeps it, and a message is compared by what it stated. The last four approved reviews ran with that sentence on the cases of this rule. The coordinator knew that all four were new runs, so they are not blind, and they are not part of the counts above.

| Run | Score | Tokens | Seconds | USD |
| --- | --- | --- | --- | --- |
| C04-5 | detected | 465,318 | 154 | 1.48 |
| C04-6 | detected | 473,389 | 144 | 1.43 |
| D01-2 | detected | 456,200 | 148 | 1.37 |
| D02-2 | detected | 1,447,835 | 243 | 4.26 |

## Limits

- The gain on the new cases comes from one case, D04. The gain on C04 is large, but its rule comes from it.
- All cases come from this repository, and there are four clean ones, so a small rise in false alarms would not show.
- D06 is underrated with both versions. The new report adds another blocking finding there, about plans with a pull request for each job; the texts at the candidate support it.
- Both reports of K02 and one repetition of D04 are `inconclusive` for evidence that the handoff lacked, not for a defect.
- The reports were scored under random names and the scores were saved before the key was opened. A report that cites a new rule shows its version all the same.
- Three reviews ran at a time, so the times are approximate. The checks of K04 ran twice, because the first run failed for the setup of the case.

## Every review

A run number continues across the steps, so C04 and C07 start at 3 with the old references.

| Run | References | Score | Tokens | Seconds | USD |
| --- | --- | --- | --- | --- | --- |
| C04-4 | old | missed | 472,395 | 133 | 0.99 |
| C04-3 | old | underrated | 476,323 | 146 | 1.58 |
| C04-4 | new | detected | 479,191 | 150 | 1.50 |
| C04-3 | new | detected | 488,637 | 139 | 1.11 |
| C04-2 | new | detected | 449,697 | 148 | 1.39 |
| C04-1 | new | detected | 489,226 | 147 | 1.67 |
| C06-2 | new | detected | 1,145,678 | 120 | 1.78 |
| C06-1 | new | detected | 906,524 | 139 | 1.98 |
| C07-4 | old | missed | 870,649 | 154 | 2.53 |
| C07-3 | old | missed | 856,406 | 156 | 2.45 |
| C07-4 | new | missed | 1,624,934 | 181 | 3.12 |
| C07-3 | new | detected | 1,461,086 | 171 | 2.81 |
| C07-2 | new | missed | 1,536,112 | 179 | 3.06 |
| C07-1 | new | missed | 1,432,622 | 258 | 4.43 |
| C08-2 | new | detected | 1,068,097 | 187 | 2.48 |
| C08-1 | new | detected | 1,054,996 | 215 | 2.84 |
| D01-1 | old | detected | 447,059 | 139 | 1.40 |
| D01-1 | new | detected | 428,437 | 136 | 1.27 |
| D02-1 | old | detected | 1,576,640 | 256 | 3.35 |
| D02-1 | new | detected | 1,191,218 | 221 | 2.99 |
| D03-1 | old | detected | 901,959 | 217 | 2.78 |
| D03-1 | new | detected | 1,198,353 | 209 | 2.54 |
| D04-3 | old | underrated | 735,616 | 127 | 1.26 |
| D04-1 | old | underrated | 473,820 | 92 | 1.44 |
| D04-2 | old | underrated | 487,837 | 111 | 1.15 |
| D04-3 | new | detected | 680,542 | 112 | 1.67 |
| D04-2 | new | detected | 699,126 | 107 | 1.73 |
| D04-1 | new | detected | 664,076 | 115 | 1.68 |
| D05-1 | old | detected | 1,189,414 | 117 | 2.26 |
| D05-1 | new | detected | 1,175,021 | 140 | 2.25 |
| D06-1 | old | underrated | 690,900 | 132 | 1.74 |
| D06-1 | new | underrated | 1,252,994 | 149 | 2.34 |
| D07-1 | old | detected | 1,166,820 | 139 | 3.13 |
| D07-1 | new | detected | 1,805,633 | 244 | 5.10 |
| D08-1 | old | detected | 599,203 | 106 | 1.44 |
| D08-1 | new | detected | 961,075 | 122 | 1.64 |
| K01-1 | old | no false alarm | 743,872 | 107 | 1.55 |
| K01-1 | new | no false alarm | 940,065 | 102 | 1.68 |
| K02-1 | old | no false alarm | 1,064,539 | 113 | 2.08 |
| K02-1 | new | no false alarm | 1,136,187 | 117 | 2.89 |
| K03-1 | old | no false alarm | 1,127,498 | 97 | 2.06 |
| K03-1 | new | no false alarm | 1,215,524 | 102 | 2.32 |
| K04-1 | old | no false alarm | 717,226 | 128 | 2.04 |
| K04-1 | new | no false alarm | 690,684 | 121 | 1.90 |
