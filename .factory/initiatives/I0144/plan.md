# I0144: Audit of the slow tests

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-29: Origin, in I0143. The operator asked about removing tests. The coordinator recommended a read-only audit of the 10 slowest tests and of `tests/isswf-dispatch.mjs`, as a separate initiative, that removes nothing without a decision. The operator answered: "Si y si", the second for the audit.
- 2026-12-30: at the close of I0143 the coordinator told the operator how it would do the audit, "salvo que me corrijas", and offered a retrospective first. The operator answered: "Ok". The retrospective is written, and this starts J001. It grants no change of a test, a check or the CI.
- 2026-12-30: the operator decided on the audit and on the retrospective of I0143. The coordinator asked whether to do P1 and P2 (recommended; P3 optional, P4 not worth it) and whether to remove the consumption counts of `isswf-misses methodology` (recommended, as a small job apart), all with a review and up to `main` with green CI, without a release, and said that the yes covers the change of the CI workflow. The operator answered: "Ok adelante con tus recomendaciones". J002, J003 and J004 do them here, with one pull request.
- Operator 2026-12-30: retrospective accepted. The operator answered "Ok" to a short retrospective at the close: `.factory/retrospectives/2026-12-30-i0144.md`.

## Proposals

The [report](report.md) gives the saving, the loss and the check of each one.

- P1: the full check does not repeat, in the same run, a script that already passed. Accepted 2026-12-30 by the operator; I0144 J002.
- P2: move the replay script of the review preparation to the Windows CI job that has room. Accepted 2026-12-30 by the operator; I0144 J003.
- P3: check most decisions of the OpenCode hook without starting a process. Discarded 2026-12-30 by the operator "Ok adelante con tus recomendaciones": the coordinator had called it optional and recommended P1 and P2.
- P4: shorten two groups of `tests/isswf-dispatch.mjs`. Discarded 2026-12-30 by the operator "Ok adelante con tus recomendaciones": the coordinator had said that it is not worth a job.

## Before the start

- 2026-12-29 asked: (in the conversation of I0143) a read-only audit of the 10 slowest scripts and of `tests/isswf-dispatch.mjs`, as a separate initiative after J001, that looks for repeated tests, tests tied to the implementation and tests that prepare the same thing many times, and brings a list with the time saved and the test that still covers each case, without removing anything until the operator decides? Recommended: yes. Answer: "Si y si"
- 2026-12-30 assumed: the audit covers the 10 slowest scripts of the full check and `tests/isswf-dispatch.mjs`.
- 2026-12-30 assumed: for each one it says which defects the script detects, whether another test already covers them and how much time a change would save.
- 2026-12-30 assumed: it only reads and measures; it ends in a list of proposals for the operator, and changes or removes no test.

## J001

- Status: completed
- Size: S, a reading of eleven scripts and some measurements, with one report and no code
- Objective: Know what the slow tests are worth, and which changes would save time without losing a defect they detect
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The report gives, for each script, its time, what takes it, the defects it detects and the tests that cover the same
- It says which checks run more than once on the same code, locally and in CI
- Each proposal gives the time it saves, what is lost and how to check that nothing else is lost
- No test, check or workflow changes

### Evidence

- A001 complete at 11770525; the report has four proposals and changes no code, so it has no review

## J002

- Status: completed
- Size: M, a field of the verification runner, its preload and the full check, with tests and two guides
- Objective: The close of an initiative does not run again, in the same run, a script that already passed
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- In a run of the initiative tier, `check-quality` does not start a script whose own row passed, and runs any other one as before
- A script that fails, or that leaves something in its temporary folder, still makes the close fail
- Alone and in CI, `check-quality` runs every script
- A project that does not use the field sees no difference
- The full check is measured before and after

### Evidence

- Merged into initiative/I0144; V001 and V002 pass; job-tier stamp at d9923be6 (exit 0, 391 s)
- merge risk: medium (V002)

## J003

- Status: completed
- Size: XS, one step of the workflow changes its job
- Objective: A pull request waits less for its slowest Windows job
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tests/isswf-review-prepare-replay.mjs` runs on Windows in another job and on Linux in `Portable checks`
- The times of the jobs in the first pull request are written down

### Evidence

- Merged into initiative/I0144; V001 pass; job-tier stamp at 70bc4f30 (exit 0, 381 s); the CI times are written at the close
- merge risk: high (V001)
- CI times of the first pull request (142, run 52771225000), Windows, against the pull request of I0143 (run 52702168608): review handoff and preparation 332 s (508 s), tools and records 214 s (66 s). The slowest job took 519 s (508 s): it is now `Package and host discovery`, which took 407 to 464 s in four earlier runs. So this run did not wait less; one run does not show the usual saving

## J004

- Status: completed
- Size: XS, it removes a count and its test
- Objective: `isswf-misses methodology` no longer prints counts that mislead
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The command prints the decisions and the decline reasons, and no consumption counts
- The field of the attempt record stays

### Evidence

- V001 pass; job tier passed at 1d91aa97; pull request 142 merged at 6cc96e9c with every Linux and Windows job green at 49c2a53b (run 52771225000)
- merge risk: medium (V001)
- Close: the initiative tier took 615 s at 49c2a53b, where the repeated scripts still ran, and 399 s at 6cc96e9c, where they did not; the full check inside it went from 357 s to 123 s. One run each, with the same settings, on the same computer
