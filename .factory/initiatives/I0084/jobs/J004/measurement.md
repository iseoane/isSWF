# I0084 J004: the initiative-branch flow measured on I0080

Measured by the coordinator on 2026-12-06 with the J001 method (`gh run list --workflow quality.yml`, wall minutes = `updatedAt - createdAt`), over every Quality run whose branch or main-push title names I0080 (2026-12-05 to 2026-12-06). I0080 is the first initiative run under `Integration: initiative-branch`.

## I0080 figures

| Trigger | Runs | Wall minutes | Failed | Cancelled |
| --- | --- | --- | --- | --- |
| Initiative PR #493 | 4 | 23.7 | 1 | 2 |
| Job PRs to main (J007 #492, J008 #494) | 4 | 14.6 | 0 | 2 |
| Push to main after a merge | 3 | 20.7 | 0 | 0 |
| All | 11 | 59.0 | 1 | 4 |

- I0080 had eight code jobs (J002-J009). Five of them (J002-J006) merged into `initiative/I0080` with no PR and no CI run. Records-only pushes to main ran no CI.
- At the J001 rate of about 2.5 runs per merged PR, eight per-job PRs would cost about 20 runs and, at the I0080 average of 5.4 minutes per run, about 108 wall minutes. Measured: 11 runs and 59 minutes, about 45 % fewer of each.
- J007 and J008 went to main through their own PRs because they fixed tools the flow itself runs from main; without them the count would be 5 runs.

## Late-failure cost

- One CI failure was found only at the initiative PR: `isswf-handoff coverage` ignored the reviews of jobs whose records were already on main, so PR #493 failed with 16 commits reported as unreviewed. It was a defect of the flow's tooling, not of a job's code.
- Cost: J008 (one Pi worker run, two review rounds, one job PR with 2 runs and one main run) and J009 (one review of the main-merge conflict resolution), about 1.5 hours of wall time, and one more initiative PR run.
- Two other flow defects surfaced before the initiative PR, not in CI: the plan commit guard refused records that a merge of main carried (J007), and a conflict resolution recorded as a later round of an existing job breaks that job's review chain (handled by giving the merge its own job, J009).

## Recommendation for the operator

Keep the opt-in initiative-branch flow. It cut CI runs and wall time by about 45 % on its first initiative, and the defects it exposed are fixed (J007, J008). Adjust one thing before it becomes the default: a merge of main into the initiative branch that needs conflict resolution should have a documented home (its own small job, as J009) so the review chain stays valid. Measure one or two more initiatives before deciding on making it the default.
