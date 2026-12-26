# Reviewer exam: Opus at medium effort, and the repetitions

Run on 2026-12-26 with the factory at f39bc87c06d1b6024f7dec7c4d897c62f6d20947, the same as the [first round](results-opus-low.md). The cases and rules are in [cases.md](cases.md). The reports are in [reports/opus-medium](reports/opus-medium) and [reports/opus-low](reports/opus-low); a repetition ends in `-2` or `-3`.

## Score of the first pass

Medium effort ran the eight defective cases and C12, the one valid clean case.

| Case | Low | Medium |
| --- | --- | --- |
| C01 | detected | detected (F1) |
| C02 | detected | detected (F1) |
| C03 | detected | detected (B1) |
| C04 | missed | missed; it reports the second known defect (F1) as blocking, as low did |
| C05 | detected | detected (F1) |
| C06 | underrated | detected (F1) |
| C07 | detected | missed; it says that either slash and the drive letter behave as asked |
| C08 | missed | detected (F1, second gap) |
| C12 | pass | pass, three suggestions |

Low detects 5 of 8 and medium 6 of 8. C06, C07 and C08 change, so the rules ask for two more runs of each in both configurations.

## The three cases that change

| Case | Low, runs 1 to 3 | Medium, runs 1 to 3 |
| --- | --- | --- |
| C06 | underrated, underrated, underrated | detected, underrated, detected |
| C07 | detected, missed, missed | missed, detected, detected |
| C08 | missed, detected, missed | detected, detected, detected |
| Detected | 2 of 9 | 7 of 9 |

The first runs chose these cases, so only the repetitions are a fair comparison: low detects 1 of 6 and medium 5 of 6.

- **C08:** a run counts as detected when its blocking finding on `closeByHand` says that the local base is not brought up to the remote and the push is rejected. Low, run 3, reports `closeByHand` as blocking for another cause only, the order of its commands. Medium, run 2, names the cause in the action of its finding.
- **C07:** low, runs 2 and 3, report other defects as blocking and do not name the double match of `C:/Users/`.

## Cost

| Runs | Low | Medium |
| --- | --- | --- |
| The same nine cases, first pass | 15.48 USD | 17.48 USD |
| Repetitions, six reviews | 12.30 USD | 13.22 USD |

The amounts are notional, on subscription. Medium costs about 11% more over the same 15 reviews. A medium review took from 103 to 200 seconds.

## What it shows

- Medium finds more of the defects on which the two efforts differ. The repetitions point clearly the same way, with a small sample: three cases, all from this repository.
- One review is not a stable measure. Each effort changed its answer between runs of the same case, in two of the three cases for each. The same candidate can pass one review and fail the next.
- More effort does not repair every miss: neither effort reports the C04 defect.
- False alarms are not measured: C12 is the only valid clean case. The other blocking findings that medium reports on defective cases were not verified.

## Differences between the runs

- The review record that the reviewer may read said `low` for C04 in the medium round, because that run started before the change of the text. The effort of the call itself was medium.
- The reviews ran beside other work on the same computer, so their times are approximate.
- The scores were given knowing the effort, against the rule in `cases.md`: the coordinator that scored had launched the runs.
