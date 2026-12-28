# Recorded runs against the first table

Counted on 2026-12-28 at a24ec8ec with the rules of [brief-r1.md](jobs/J001/brief-r1.md), which were committed before the count. No model was called.

## Answer

- **The first table stays, and the records do not prove it.** No pair of groups can correct it. For size M, `opus` medium has 6 jobs and the rule asks for 10.
- **The size matters.** With the same worker (`sonnet` medium) and the same reviewer (`opus` low), 81% of the S jobs passed their first review and 48% of the M jobs did (48 of 59 and 10 of 21; Fisher p = 0.005). This is not one of the comparisons of the decision rule, and it supports a table by size. Two checks made after the count do not change it: without I0108, which has many of these jobs, the shares are 94% of 32 and 59% of 17 (p = 0.005); and with the unreadable jobs since I0117 read by hand as `sonnet` medium with `opus` low, the defaults of those days, they are 82% of 68 and 53% of 30 (p = 0.005).
- **No cheaper worker is shown to be enough.** No group of S jobs with less effort or a cheaper model has 10 jobs that can be compared.
- **The kind of job cannot be tested.** No record has a field for it. "Design-heavy" stays a judgment of the coordinator in the brief.

## Groups

425 jobs have an attempt and a first review. 166 cannot be read by the rules, because the size, the verdict, the model or the effort is missing or free text; most are older than I0076. 8 had attempts of several authors before the review and are apart: I0077 J005; I0103 J008; I0104 J003, J005, J019; I0121 J001, J003, J004. The other 251 are counted; the table shows the groups with 5 or more verdicts, and 32 jobs are in smaller ones. The share leaves out the inconclusive ones.

| Size | Reviewer | Author | Pass | Fail | Inconclusive | Passed | Initiatives |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M | opus low | coordinator | 3 | 2 | 0 | 60% | I0110 to I0130 |
| M | opus low | opus medium | 4 | 2 | 0 | 67% | I0108 to I0108 |
| M | opus low | sonnet medium | 10 | 11 | 3 | 48% | I0104 to I0128 |
| M | opus medium | coordinator | 1 | 4 | 2 | 20% | I0061 to I0138 |
| M | opus medium | deepseek high | 0 | 8 | 1 | 0% | I0076 to I0094 |
| M | opus medium | sonnet medium | 1 | 9 | 1 | 10% | I0059 to I0103 |
| S | gpt-6.2-sol medium | deepseek high | 0 | 8 | 0 | 0% | I0100 to I0103 |
| S | opus low | coordinator | 9 | 6 | 0 | 60% | I0127 to I0134 |
| S | opus low | sonnet medium | 48 | 11 | 5 | 81% | I0104 to I0129 |
| S | opus medium | coordinator | 4 | 5 | 0 | 44% | I0058 to I0139 |
| S | opus medium | deepseek high | 10 | 7 | 3 | 59% | I0076 to I0094 |
| S | opus medium | deepseek medium | 2 | 6 | 0 | 25% | I0080 to I0086 |
| S | opus medium | sonnet medium | 10 | 14 | 2 | 42% | I0058 to I0093 |
| XS | gpt-6.2-sol medium | coordinator | 4 | 3 | 0 | 57% | I0099 to I0101 |

## Comparisons that the rule allows

| Size and reviewer | Groups | Passed | Result |
| --- | --- | --- | --- |
| S, `opus` medium | `deepseek` high against `sonnet` medium | 59% of 17 against 42% of 24 | no difference (17 points, p = 0.35) |

Every other pair has a group below 10. The closest ones, only as a sign:

- M, reviewer `opus` low: `opus` medium 4 of 6 against `sonnet` medium 10 of 21 (p = 0.65).
- S, reviewer `opus` medium: `deepseek` medium 2 of 8 against `deepseek` high 10 of 17 (p = 0.20).

## The earlier comparisons

| Comparison in the plan | This count |
| --- | --- |
| Worker, DeepSeek high better than medium | same direction, and too few jobs to support it |
| Worker, Sonnet high no better than medium | cannot test it: Sonnet high ran in single jobs |
| Worker, Opus medium for M or design-heavy jobs | same direction, and too few jobs to support it |
| Reviewer, `gpt-6.2-sol` against Opus, and Opus low against medium | cannot test them: a first review says how the work was, not what the reviewer missed |

## What else changed

- **The reviewer.** S jobs of `sonnet` medium passed 81% with `opus` low and 42% with `opus` medium. The initiatives are different ones, and so are the rules, the guards and the briefs of each time. It is not a measure of the reviewer, but it shows that a rate is comparable only while the reviewer is the same. The reviewer went back to `opus` medium after 2026-12-26, so the 81% is not the rate to expect now.
- **The choice of the worker.** `opus` medium was given to jobs that looked harder, and `deepseek` ran in initiatives of its own.
- **The model version.** `sonnet` and `opus` are aliases that moved from 5.5 to 5.6 on 2026-12-21.
- **Cost.** It is not in the records of most jobs, so it is not compared.

## Agreement with the retrospective of 2026-12-26

For I0108 to I0134 this count finds 129 first reviews and 37 failed; the retrospective found 130 and 37.

- The missing one is I0108 J028, which has a review and no attempt record.
- The retrospective gives 29 failed ones to workers and 8 to the coordinator; this count gives 27 and 10. In I0121 J001 and I0127 J016 the coordinator made the last attempt before the review, after the attempts of a worker.

Ten jobs chosen at random were read by hand. Nine agreed. In I0108 J018 the reviewer ran with `opus` medium and the count said low; it is corrected in the table. A search for the same case, a line with two efforts, found no other error.

## For J002 and J003

- **Table:** the one that the plan approves, with no change.
- **When to look again:** after 20 reviewed jobs of workers since the last look. Half of the initiatives since I0108 have 3 or fewer of them, so this is several initiatives. A group needs 10 verdicts; in all this history only `sonnet` medium reached it for M.
- **What to compare:** in automatic mode each size has one model, so there is no second group. The look has to use the share of one group: a low one suggests a stronger worker for that size, and a high one a trial of a cheaper one. It counts only the jobs since the reviewer or the table last changed.
- **What to record:** the size, the model, the effort and the verdict need fixed fields. Free text made 166 of 425 jobs unreadable here.
