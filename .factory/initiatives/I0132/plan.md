# I0132: Record how to start the application and say what to look at

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin and start of I0132. The operator asked to add two ideas of Addy Osmani's article "How to hand Claude Code bigger work" (https://x.com/addyosmani/status/2136723307953262903, tips 1 and 12) to the future actions, and then: "lo de la receta para arrancar la app y el resumen de que mirar, ¿lo podemos atacar ya no?". The coordinator asked three questions, whose options said that the answer creates I0132 with one S job and takes it to the merge into main on green CI, with no release.
- Operator 2026-12-26: when to ask for the start recipe: "Setup y primer uso". Setup asks, and in a project already set up the coordinator offers it once, when a change affects the running application. A no is recorded and not asked again.
- Operator 2026-12-26: whether the worker may start the application without asking each time: "Sí, solo lo registrado". Only the recorded commands, locally, with test data, stopping what it started. Any other external effect still needs permission. The reviewer does not start it and assesses the worker's evidence.
- Operator 2026-12-26: where the summary goes: "También antes del merge". It goes in the initiative's close report and in the pull request description.
- Coordinator 2026-12-26: The summary does not make the merge wait, because the initiative start already covers it. The coordinator sends the same lines to the operator when it opens the pull request.
- Coordinator 2026-12-26: No tool or guard. Whether a change affects the running application, and what is hardest to undo, are judgments that no path or field shows.
- Operator 2026-12-26: retrospective skipped at close. The operator answered "4 no la hagas".

## Proposals

None.

## J001

- Status: completed
- Size: S, instruction and guide text only, with no code
- Objective: A project can record how its application starts and jobs use it, and the operator gets a short summary of what to look at before the merge and at the close
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Setup offers the start recipe once and records the approved recipe, that it does not apply, or the refusal.
- In a project without that record, the coordinator offers it once, and the job does not wait for the answer.
- The worker starts the application only with the recorded commands that its brief carries, and stops what it started.
- The pull request and the close report say what is hardest to undo, what was run, what was not checked and what was decided without the operator.
- The guides in both languages agree with it.

### Evidence

- Review V001 failed with one blocking finding, which was corrected; V002 passes. The full check passed at f39bc87c06d1b6024f7dec7c4d897c62f6d20947 (94 of 94).
- Pull request #123 merged as bab54cdb095928c71a2fca6f670d75b6c80fd959, with green CI on Linux and Windows at f39bc87c06d1b6024f7dec7c4d897c62f6d20947 (run 51922983818).
- merge risk: high (V002), by the mechanical floor of `.agents/roles/worker.md`; the start of I0132 covers it.
- Close verification: the CI run 51923972264 at bab54cdb095928c71a2fca6f670d75b6c80fd959, which runs the full check. Two local runs at that commit failed under load: 92 of 94 with test timeouts beside the I0133 reviews, and 93 of 94 with a time budget of `tests/isswf-integrate-initiative.mjs` at 85 % beside another project's build. The plugin test and that test passed alone.
