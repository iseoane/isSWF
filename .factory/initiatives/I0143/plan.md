# I0143: Property tests in isSWF and in the projects that use it

Type: feature

Integration: initiative-branch

## Decisions

- 2026-12-29: the operator shared an article on verification loops (https://x.com/BHolmesDev/status/2138010573598032078) and said that the factory must serve its own code and also the developments made with it. The coordinator proposed two jobs: try property tests on the command guard, and then offer the method in the factory only when the operator has seen the result of the first. The operator answered: "Si pero solo para laa properties de momento". TLA+ stays in `docs/en/future-actions.md`.
- 2026-12-29: the operator asked about removing tests. The coordinator recommended a read-only audit of the 10 slowest tests and of `tests/isswf-dispatch.mjs`, as a separate initiative after J001, that removes nothing without a decision. The operator answered: "si".
- Coordinator 2026-12-29: a disposable probe before the brief compared 1935 single variants and 20000 pairs of variants of known commands. It found no false alarm and one defect that meets the answer below: the guard refuses `time npx x` but not `sudo time npx x`. It also showed that random pairs give invalid commands, so the test builds each command by layers. J001 grows from S to M because it corrects the guard.

## Proposals

- P1: a long flag with a separate value after a prefix hides the command from the guard, as in `sudo --user me npx x`, `env --unset X npx x` and `xargs --max-args 1 npx x`. The review of J001 found it (F3 of V001); it was there before.
- P2: the guard does not read a command inside `"$(npx x)"` or backticks, nor in the text of `bash -c`, `eval` or `pwsh -Command`, nor after `stdbuf` or `setsid`. The probe of J001 found it. Reading them changes what the guard refuses.

## Before the start

- 2026-12-29 asked: when a property test finds a real defect of the guard, correct it inside J001 when it is small and does not change what the guard is meant to refuse, and bring any other to the operator? Recommended: yes. Answer: "Si"
- 2026-12-29 assumed: a small generator of our own with a fixed seed, without `fast-check` or another new dependency.
- 2026-12-29 assumed: J001 covers only the command guard, `checkCommand` in `tools/isswf-command-core.mjs`, and the new test adds a few seconds to the checks.
- 2026-12-29 assumed: each defect found stays as an ordinary test with its literal command.

## J001

- Status: in-progress
- Size: M (one new test and a small correction of a guard)
- Objective: Generated variants of a command show whether the command guard gives the same verdict to equivalent forms
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: The Windows run of the reviewed candidate, and then the merge into the initiative branch.

### Acceptance

- Equivalent forms of a refused command, with other quotes, spaces, prefixes or a chained command before it, are refused by the same rule, and the same forms of an allowed command are allowed
- The seed is fixed, and a failure prints the seed and the literal command that reproduces it
- The test fails when a rule of the guard is broken on purpose
- The report gives the defects found, the false alarms, the time of the test and the cost of writing it

## J002

- Status: awaiting-human
- Size: M (shared methodology for the coordinator, the worker and the reviewer, and a case in another project)
- Objective: The factory proposes property tests when a change suits them, in any project and language
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: The operator decides with the result of J001 whether this job goes on.
- Next step: Show the result of J001 to the operator.

### Acceptance

- The coordinator recognizes when a change suits a property test and writes the rule in plain language in the brief
- The worker uses the library that the project already has, keeps the seed and turns each failure into an ordinary test; nothing is installed without permission
- The reviewer checks that the rule does not copy the implementation and that the test fails with a fault made on purpose
- The method is optional and is tried in a project with another language and without the folders of isSWF
