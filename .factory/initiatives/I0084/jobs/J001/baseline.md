# I0084 J001: CI baseline

Measured by the coordinator on 2026-12-05 from the last 400 runs of the Quality workflow (2026-11-14 to 2026-12-05). The figures are wall-clock minutes per run, which is the duration of the run's slowest job. Runner minutes are higher, because each run has three jobs, one of them on Windows.

## Method

`gh run list --workflow quality.yml --limit 400 --json databaseId,event,headBranch,status,conclusion,createdAt,updatedAt`. Runs are grouped by `i00NN` in the branch name, and wall minutes are `updatedAt - createdAt`.

## Totals

| Trigger | Runs | Wall minutes |
| --- | --- | --- |
| Pull request | 219 | 1051 |
| Push to main | 181 | 802 |
| All | 400 | 1852 |

- 159 PRs were merged in the period, so each merge costs about 2.5 runs: 1.4 on the PR, and 1.1 more on main after the merge.
- Failed PR runs: 29 (13 %). Cancelled runs (superseded by concurrency): 68 (17 %).
- Per initiative (I0057 to I0079): 1 to 42 runs, usually 1 to 2 runs per PR. The worst cases are I0066 (42 runs, 168 min), I0058 (18) and I0071 (16).

## Reading

- About 43 % of all CI time is the post-merge run on main. That run repeats checks that already passed on the PR's exact head. One PR per initiative removes it for every job except the last.
- Runs on docs-only or records-only PRs are not separated in this data. J002 measures them directly.
