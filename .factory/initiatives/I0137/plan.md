# I0137: The report of a tier run survives a lost output

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-27: Origin and start of I0137. Issue #129 asks to keep the report of a failed tier run when the caller loses its output. The coordinator triaged it as ready for an agent and asked the operator whether to open an initiative of one job, take it up to the merge into `main`, set the label `ready-for-agent` and then publish 1.14.4. The operator answered "Dale, no saques release aun": the initiative and the label are granted, and the release is not.
- Coordinator 2026-12-27: each checkout keeps its own reports, in its own Git directory and not in the common one, because two worktrees that verify at the same time would overwrite each other's report.
- Coordinator 2026-12-27: a run with a failed check writes a file of its own, which a later run without failures does not replace. In the case of the issue the second run passed, and one file for the last run would have lost the failure again.
- 2026-12-27: Before the close, the coordinator asked what to do with the open proposal on the worker profile: note it as a future action, discard it, or do it now as a separate change with its review and pull request. The operator chose "Hacerla ya", and later approved the text and the merge of pull request #131: "Sí, fusionar (Recomendado)".
- Operator 2026-12-27: retrospective skipped at close. The coordinator named the known lesson when asking: the tasks of V001 and V002 were written by hand and left out the gate-tamper flags that the task file of `isswf-review-prepare` names, which cost a third round.

## Proposals

- Remove the temporary folders of isSWF when an initiative closes. The tests that finish already clean up (I0127 J010), but a run that is killed or times out leaves its folders, and nothing collects them: on 2026-12-27 they held 1.2 GB of `/tmp` and a test failed on its quota. A command that the close always runs would remove only folders of isSWF that are old and not in use. The operator suggested doing it at the close of each initiative, on 2026-12-27. Accepted 2026-12-27 by the operator as a future action: "Ok apuntalo en future actions".
- Tell the worker to read the saved report before it runs a tier again. Only the guide names the report today, so a worker that lost standard error too may repeat the run. One line in `.agents/roles/worker.md`. Accepted 2026-12-27 by the operator: "Hacerla ya". Resolved: pull request #131, merged as e37fac74, after a code-only review that passed; its two wording suggestions were applied.

## J001

- Status: completed
- Size: S, one flow in one tool, with its test and guide, and no special risk
- Objective: After a tier run whose output was lost, the failing check and test can still be read
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A tier run leaves its report in the Git directory of its checkout, also when a check fails or no stamp is written.
- A later run without failures does not replace the report of the failed one.
- The run says where the report is when it ends with a failed check, and the guide says it in both languages.
- A report that cannot be written changes neither the result nor the exit code of the run.

### Evidence

- Attempts [A001](jobs/J001/A001.md) and [A002](jobs/J001/A002.md); reviews [V001](jobs/J001/V001.md), [V002](jobs/J001/V002.md) and [V003](jobs/J001/V003.md) pass. V003 assesses the changes to the check runner and the quality files at 998eddc884f8d9ba943ca000461c4a865939c8ae.
- The initiative tier passed at 6e320c50e8dd1d102c5e92cb0b8aa20ae4a594a0 (94 of 94), and its saved report was identical to its output.
- Pull request #130 merged as a7b143fb8c4f794531a36f0d6e2dff495d3ff182, with green CI on Linux and Windows at 6e320c50e8dd1d102c5e92cb0b8aa20ae4a594a0. `main` is green after it and after #131: [close-verification.json](close-verification.json).
