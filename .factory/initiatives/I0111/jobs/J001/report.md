# I0111 J001: merge risk levels against the recorded misses

Measured 2026-12-22 on `main` at `a0c782a511d2829e2c6fd18f0e2c8683631d0c7e`.

## Recommendation

**Keep the merge risk gate in `observe`.** No miss came from a job graded `low`, but the sample is too small to show that `low` is safe. Enforcing would also have asked the operator for a recorded decision on 24 of the 35 reviewed jobs (69 %).

Measure again when 34 reviewed `low` jobs have been integrated (there are 11 now), or at the first miss of a `low` job. With no miss in 34 jobs, the 95 % upper bound for `low` falls just below today's overall miss rate of 8.6 %. The gate mode is the operator's decision; this job does not change it.

## Result

The sample is the completed jobs of I0113 to I0122: 37 jobs, 35 with a review. Each level is the one the gate reads, the `Overall level:` of the job's last review.

| Level | Jobs | Misses |
| --- | --- | --- |
| low | 11 | 0 |
| medium | 20 | 2 |
| high | 4 | 1 |
| Total reviewed | 35 | 3 (8.6 %) |

I0114 J001 and I0116 J002 have no review, so the gate reads `none` for them. They are not in the table.

## The three misses

| Job | Level | Kind | Defect | In the ledger |
| --- | --- | --- | --- | --- |
| I0121 J004 | high | ci-only | OpenCode test cases started a POSIX stand-in on windows-latest (CI run 50905216606) | yes |
| I0114 J003 | medium | later-fix | formatting (`oxfmt`) fixed after the review | yes |
| I0114 J002 | medium | later-fix | the Pi panel did not mount under the managed launcher; the operator found it, and `1abcf43f` in I0120 J001 fixed it | no |

A `low` level let none of them through. In `enforce`, all three jobs would have waited for a decision. That decision alone would not have revealed the defects: the first needed a Windows run and the third a run under the managed launcher.

## How sure this is

- **The absence of misses in `low` is weak evidence.** If `low` jobs failed as often as all jobs, 11 jobs would still show no miss 37 % of the time. The data are compatible with a miss rate for `low` of up to 24 % (95 % upper bound). These figures treat jobs as independent, which is a simplification.
- **Recent jobs had little time to fail.** I0122 was merged today, so a later fix of its jobs could still appear.
- **The gate reads only the last review.** A second review that covers only a correction can lower the level of the whole job. It lowered `medium` to `low` in I0121 J007 and I0122 J001, and `high` to `medium` in I0121 J001, J002 and J003. None of the five has a recorded miss, but part of `low` describes a correction and not the job.
- **Misses can be missing.** The I0114 J002 defect was not in the ledger; reading the later fixes found it.

## Method

- Levels: `lastReview` of `tools/isswf-merge-risk-core.mjs` over the review records of each completed job.
- Misses: the ledger, `isswf-misses detect`, the CI runs of the nine pull requests (82, 89, 91 to 97) and the reverts on `main` since 2026-12-18. One CI run failed and two were cancelled; there were no reverts.
- `detect` proposes any later commit that changes a reviewed file. The coordinator judged each proposal by the blame of the replaced lines and rejected those that changed older code, were part of the same job or were planned work of a later job, such as `57952076` (I0122 J002) for I0122 J001.
- No model call, eval-builder or other billed call was made. No earlier record was edited, so the ledger still lacks the I0114 J002 miss.
