# I0144: Audit of the slow tests

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-29: Origin, in I0143. The operator asked about removing tests. The coordinator recommended a read-only audit of the 10 slowest tests and of `tests/isswf-dispatch.mjs`, as a separate initiative, that removes nothing without a decision. The operator answered: "Si y si", the second for the audit.
- 2026-12-30: at the close of I0143 the coordinator told the operator how it would do the audit, "salvo que me corrijas", and offered a retrospective first. The operator answered: "Ok". The retrospective is written, and this starts J001. It grants no change of a test, a check or the CI.

## Proposals

The [report](report.md) gives the saving, the loss and the check of each one.

- P1: the full check does not repeat, in the same run, a script that already passed.
- P2: move the replay script of the review preparation to the Windows CI job that has room.
- P3: check most decisions of the OpenCode hook without starting a process.
- P4: shorten two groups of `tests/isswf-dispatch.mjs`.

## Before the start

- 2026-12-29 asked: (in the conversation of I0143) a read-only audit of the 10 slowest scripts and of `tests/isswf-dispatch.mjs`, as a separate initiative after J001, that looks for repeated tests, tests tied to the implementation and tests that prepare the same thing many times, and brings a list with the time saved and the test that still covers each case, without removing anything until the operator decides? Recommended: yes. Answer: "Si y si"
- 2026-12-30 assumed: the audit covers the 10 slowest scripts of the full check and `tests/isswf-dispatch.mjs`.
- 2026-12-30 assumed: for each one it says which defects the script detects, whether another test already covers them and how much time a change would save.
- 2026-12-30 assumed: it only reads and measures; it ends in a list of proposals for the operator, and changes or removes no test.

## J001

- Status: awaiting-human
- Size: S, a reading of eleven scripts and some measurements, with one report and no code
- Objective: Know what the slow tests are worth, and which changes would save time without losing a defect they detect
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: The operator decides which of the proposals P1 to P4 to do. The coordinator recommends P1 and P2.
- Next step: The answer of the operator on P1 to P4; the report is ready.

### Acceptance

- The report gives, for each script, its time, what takes it, the defects it detects and the tests that cover the same
- It says which checks run more than once on the same code, locally and in CI
- Each proposal gives the time it saves, what is lost and how to check that nothing else is lost
- No test, check or workflow changes
