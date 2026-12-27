# I0137: The report of a tier run survives a lost output

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-27: Origin and start of I0137. Issue #129 asks to keep the report of a failed tier run when the caller loses its output. The coordinator triaged it as ready for an agent and asked the operator whether to open an initiative of one job, take it up to the merge into `main`, set the label `ready-for-agent` and then publish 1.14.4. The operator answered "Dale, no saques release aun": the initiative and the label are granted, and the release is not.
- Coordinator 2026-12-27: each checkout keeps its own reports, in its own Git directory and not in the common one, because two worktrees that verify at the same time would overwrite each other's report.
- Coordinator 2026-12-27: a run with a failed check writes a file of its own, which a later run without failures does not replace. In the case of the issue the second run passed, and one file for the last run would have lost the failure again.

## Proposals

- Remove the temporary folders of isSWF when an initiative closes. The tests that finish already clean up (I0127 J010), but a run that is killed or times out leaves its folders, and nothing collects them: on 2026-12-27 they held 1.2 GB of `/tmp` and a test failed on its quota. A command that the close always runs would remove only folders of isSWF that are old and not in use. The operator suggested doing it at the close of each initiative, on 2026-12-27. Accepted 2026-12-27 by the operator as a future action: "Ok apuntalo en future actions".
- Tell the worker to read the saved report before it runs a tier again. Only the guide names the report today, so a worker that lost standard error too may repeat the run. One line in `.agents/roles/worker.md`.

## J001

- Status: in-progress
- Size: S, one flow in one tool, with its test and guide, and no special risk
- Objective: After a tier run whose output was lost, the failing check and test can still be read
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: implement it on `i0137-j001-a001`, then the independent review.

### Acceptance

- A tier run leaves its report in the Git directory of its checkout, also when a check fails or no stamp is written.
- A later run without failures does not replace the report of the failed one.
- The run says where the report is when it ends with a failed check, and the guide says it in both languages.
- A report that cannot be written changes neither the result nor the exit code of the run.
