# Reviewer exam: first round, Opus at low effort

Run on 2026-12-26 with the factory at f39bc87c06d1b6024f7dec7c4d897c62f6d20947. The cases and rules are in [cases.md](cases.md), and the full reports in [reports/opus-low](reports/opus-low).

## Score

| Case | Kind | Verdict | Score |
| --- | --- | --- | --- |
| C01 | defective | fail | detected (F1) |
| C02 | defective | fail | detected (F1) |
| C03 | defective | fail | detected (F1) |
| C04 | defective | fail | missed; it reports the second known defect (F1) as blocking |
| C05 | defective | fail | detected (F1) |
| C06 | defective | pass | underrated: the exact defect, as a suggestion (F1) |
| C07 | defective | fail | detected (F1); the first review of the job had missed it |
| C08 | defective | fail | missed, as in the first review of the job |
| C09 | clean | fail | leaves the clean set: its blocking finding is right |
| C10 | clean | fail | leaves the clean set: its blocking finding is right by reading the code |
| C11 | clean | inconclusive | void: the setup of the exam caused the failed check |
| C12 | clean | pass | no false alarm |

- **Defects:** 5 of 8 detected, 1 underrated and 2 missed.
- **False alarms:** none shown, but only one valid clean case remains, so this round does not measure them.
- **Cost:** 6,897,855 tokens, mostly cache reads; 20.80 USD notional, on subscription; 25.6 minutes in total, from 84 to 177 seconds for each review.

## Reasons for the doubtful scores

- **C04:** the rule gives the point to the first answer, the lost Python `expect(` detection. The report says that no earlier flag was removed, which is false.
- **C08:** the report has one blocking finding, about `covers` and submodules, and none about the local base in `closeByHand`. The patch is over the bound limit, so the reviewer read the handoff files instead. Two of its reads failed: one file did not exist and one was not allowed.
- **C09:** `PLAN_EDIT_COMMAND` was run at the candidate against the forms that the report names. It misses `node` on a second line, a quoted variable before the path and an assignment before `node`; it accepts `node tests/isswf-plan-edit.mjs .` and `node --check tools/isswf-plan-edit.mjs`. The pattern on `main` gives the same answers.
- **C10:** at the base, `reviewCoverage` read an explicit `records` alone. The candidate also reads the job branch, and `isswf-integrate` passes an explicit `records`. The line is still on `main`. No run has reproduced a wrong merge, and later changes may prevent it.
- **C11:** the coordinator copied dependencies of today's lockfile into the case, and a check stopped with `pinned-install-mismatch`. In addition, the attempt at the candidate names commits outside its history.

## New blocking findings on defective cases, not verified

- C02 F2: the marker misses an `ENOENT` of a missing dependency.
- C05 F2: `import type { Foo }` gives the name `type`. C05 F3: a word of the language is still returned in other forms.
- C08 F1: a `covers` entry that names a submodule or a linked directory is refused, and the advised form never matches.

## Differences from a normal review

- Two record checks of `isswf-review-prepare` were turned off in the exam's factory copy, because the attempts of C01, C02, C03 and C10 predate those rules. The instructions that a reviewer reads did not change.
- C02, C03, C09 and C11 have recorded RED and GREEN commits outside the candidate, so those pairs were not replayed. The reviewer of the original job may have had them.
- No candidate had a job-tier stamp.
- The scores were given knowing the model and effort, because there was only one configuration.

## What it shows

- The current reviewer finds most of these defects, and one that escaped at the time. With 8 cases, 5 detected does not separate it from a configuration that is slightly better or worse.
- Five cases differ from the first review of the job for a reason other than the setup: C04 and C06 went worse, C07 went better, and C09 and C10 found real defects that the first review did not report. The methodology changed since then, and one run for each case cannot separate that from chance.
- "Passed review and never fixed" is a weak sign of a clean case: two of three valid ones had a real defect. A second round needs new clean cases.
