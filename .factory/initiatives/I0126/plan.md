# I0126: Review tasks name the control flags and the tier warns about a dirty tree

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-22: Created from proposals P1 and P2 of the I0125 retrospective (`.factory/retrospectives/2026-12-22-i0125.md`). The coordinator asked "¿Aceptas las dos?", saying that a yes plans them in a small initiative without starting it and that they would not be part of v1.13.0. The operator answered "Ok acepto ambas y entrarían en la release?". This accepts both proposals; it starts no job. The coordinator answered that they are not in the release unless the operator asks for it.
- 2026-12-22: Start of I0126. The operator wrote "Puedes atacar lo de la retro?" after the coordinator reported it as planned and not started. This starts both jobs, their integration and the merge of the initiative's pull request on green CI. It does not say that I0126 goes into v1.13.0, so the coordinator merges it after that release is tagged.
- 2026-12-22: J001 V001 passed. `isswf-integrate` refused with `gate-tamper-flagged` (`test-skip` in `tests/isswf-review-prepare.mjs`), because the coordinator's review notes left that flag out. The added line is fixture text that the test writes into a temporary project; no test is skipped. The manually started Quality run of the release (51065346871) also failed, on the identity guard and on `tests/host-discovery.mjs`, both stale since earlier changes. The coordinator asked "¿apruebas publicar este arreglo en una PR, con una revisión independiente antes, y fusionarla si pasa la CI?" and "¿apruebas integrarlo con `--gate-tamper-approved` para la señal `test-skip`?". The operator answered "hagamos el I0126, arreglo y sacamos la PR (todo preaprobado)". The coordinator passes `--gate-tamper-approved` for the flags of this initiative's jobs, adds the CI fix, which changes `.github/workflows/quality.yml`, as J003 and opens one pull request for all of it. This replaces the order of the entry above: I0126 merges before v1.13.0 is tagged, so that release contains it.
- Operator 2026-12-23: retrospective skipped at close. Answer: "Si y no", to the two questions of the close report (delete the leftovers; hold a retrospective).

## J001

- Status: completed
- Size: S, one tool that builds the review task, with its test
- Objective: The review task lists each `gate-tamper` flag of the job's diff and asks the reviewer to assess each one by its token
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tools/isswf-review-prepare.mjs` computes the flags over the whole job, test contents included, with the same function `tools/isswf-integrate.mjs` uses, and the prepared task lists every exact token and asks for an assessment of each. A job without flags gets no such text. In a later round the flags still cover the whole job. The integration gate does not change. Tests cover a flagged job, a job without flags and a delta round.

### Evidence

- Review V001 passed Standards and Spec at 0fcab8b5 with no blocking finding; the job tier at 8d0c2a73 exited 0 and later commits change records only.
- merge risk: medium (V001)

## J002

- Status: completed
- Size: XS, one earlier message in one tool, with its test
- Objective: `isswf-verify` says before the first check that a dirty tree will withhold the stamp
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When a tier run would write a stamp and the working tree is dirty, `tools/isswf-verify.mjs` prints the warning before the first check starts. The checks that run, the JSON result, the exit code and the stamp rules do not change. Tests cover a dirty tree, a clean tree and a run that writes no stamp.

### Evidence

- Review V001 passed 0a98e48e with no blocking finding and named gate-tamper:check-tool; the job tier passed there and wrote its stamp
- merge risk: low (V001)

## J003

- Status: completed
- Size: XS, one workflow branch and one stale test assertion
- Objective: A manually started Quality run passes on `main` and keeps the native packages of a release
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The identity guard of a manual run checks the commit it builds, and its pull request and push branches do not change. `tests/host-discovery.mjs` requires that the installed plugin offers Claude no isSWF subagent, as I0103 J007 decided. Nothing else in the workflow changes.

### Evidence

- Review V001 passed with one suggestion (F1), corrected in 7214717e; V002 passed d78975bc with no findings and named the three gate-tamper flags. The job tier passed there and wrote its stamp.
- merge risk: high (V002), because of the workflow path; the operator approved it (Decisions 2026-12-22)
- Manual Quality run 51185910228 passed every job on Linux and Windows at 8b160d87, before the merge.
- Pull request #103 merged as 31898836 with green CI (run 51187353328) at 8b160d87.

## Proposals

- None.
