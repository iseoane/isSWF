# I0143: Property tests in isSWF and in the projects that use it

Type: feature

Integration: initiative-branch

## Decisions

- 2026-12-29: the operator shared an article on verification loops (https://x.com/BHolmesDev/status/2138010573598032078) and said that the factory must serve its own code and also the developments made with it. The coordinator proposed two jobs: try property tests on the command guard, and then offer the method in the factory only when the operator has seen the result of the first. The operator answered: "Si pero solo para laa properties de momento". TLA+ stays in `docs/en/future-actions.md`.
- 2026-12-29: the operator asked about removing tests. The coordinator recommended a read-only audit of the 10 slowest tests and of `tests/isswf-dispatch.mjs`, as a separate initiative after J001, that removes nothing without a decision. The operator answered: "si".
- Coordinator 2026-12-29: a disposable probe before the brief compared 1935 single variants and 20000 pairs of variants of known commands. It found no false alarm and one defect that meets the answer below: the guard refuses `time npx x` but not `sudo time npx x`. It also showed that random pairs give invalid commands, so the test builds each command by layers. J001 grows from S to M because it corrects the guard.
- 2026-12-29: the operator saw the result of the pilot: one real defect found and corrected, no false alarm, about ten minutes of work, and gaps that the generated test missed and the reviewer found. The coordinator recommended, in this order: correct P1 (J003); read only `"$(...)"` and `bash -c` of P2, in a job of its own (J004); and go on with J002 as a short optional reference that the coordinator proposes only for parsers, validation, permissions and calculations, with two lessons of the pilot: build the variants by layers so that all are valid, and say that only the taught forms are tested, so it does not replace the review. The audit of the tests follows as a separate initiative. The operator answered: "Si".
- Coordinator 2026-12-30: J004 makes the guard read a quoted text in its place in the line. So it also refuses a loop that only reports with `"$(pgrep -f ...)"`, as it already did without quotes; the rule itself stays as it was.
- Coordinator 2026-12-30: for the audit of the tests, `tests/isswf-command-guard.mjs` is the first candidate: it starts more than a thousand processes and passed 80 % of its limit in several runs on a busy computer.
- 2026-12-30: the coordinator asked whether to open the pull request of the initiative to `main` and merge it when its CI passes, and recommended yes; it reported that CI passed on Linux and Windows at 7d71481c and that the local full check had failed twice by time limits on a busy computer. The operator answered: "Dale!".
- Operator 2026-12-30: retrospective accepted. The operator answered "Ok" to a short retrospective before the audit of the tests: `.factory/retrospectives/2026-12-30-i0143.md`.

## Proposals

- P1: a long flag with a separate value after a prefix hides the command from the guard, as in `sudo --user me npx x`, `env --unset X npx x` and `xargs --max-args 1 npx x`. The review of J001 found it (F3 of V001); it was there before. Accepted 2026-12-29 by the operator; I0143 J003.
- P2: the guard does not read a command inside `"$(npx x)"` or backticks, nor in the text of `bash -c`, `eval` or `pwsh -Command`, nor after `stdbuf` or `setsid`. The probe of J001 found it. Reading them changes what the guard refuses. Accepted 2026-12-29 by the operator only for `"$(...)"` and `bash -c`; I0143 J004.

## Before the start

- 2026-12-29 asked: when a property test finds a real defect of the guard, correct it inside J001 when it is small and does not change what the guard is meant to refuse, and bring any other to the operator? Recommended: yes. Answer: "Si"
- 2026-12-29 assumed: a small generator of our own with a fixed seed, without `fast-check` or another new dependency.
- 2026-12-29 assumed: J001 covers only the command guard, `checkCommand` in `tools/isswf-command-core.mjs`, and the new test adds a few seconds to the checks.
- 2026-12-29 assumed: each defect found stays as an ordinary test with its literal command.

## J001

- Status: completed
- Size: M (one new test and a small correction of a guard)
- Objective: Generated variants of a command show whether the command guard gives the same verdict to equivalent forms
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Equivalent forms of a refused command, with other quotes, spaces, prefixes or a chained command before it, are refused by the same rule, and the same forms of an allowed command are allowed
- The seed is fixed, and a failure prints the seed and the literal command that reproduces it
- The test fails when a rule of the guard is broken on purpose
- The report gives the defects found, the false alarms, the time of the test and the cost of writing it

### Evidence

- job tier passed at df0604fe; V001 and V002 pass, F1 to F4 fixed; every Linux and Windows job passed at 29dde54a (run 52618056711); merge risk: high (V002), the floor of the workflow path
- merge risk: high (V002)

## J002

- Status: completed
- Size: M (shared methodology for the coordinator, the worker and the reviewer, and a case in another project)
- Objective: The factory proposes property tests when a change suits them, in any project and language
- Depends on: J004
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator recognizes when a change suits a property test and writes the rule in plain language in the brief
- The worker uses the library that the project already has, keeps the seed and turns each failure into an ordinary test; nothing is installed without permission
- The reviewer checks that the rule does not copy the implementation and that the test fails with a fault made on purpose
- The method is optional and is tried in a project with another language and without the folders of isSWF
- The reference is short and says two things that the pilot showed: how to build valid variants by layers, and that only the taught forms are tested, so it does not replace the review

### Evidence

- job tier passed at 3e3bc866; V001, V002 and V003 pass, F1 and F2 fixed, F3 not-material; the pull request of the initiative (#141) merged as 08979283 with every Linux and Windows job passed at 7d71481c (run 52702168608)
- merge risk: high (V003), the floor of the worker role and the package list

## J003

- Status: completed
- Size: S
- Objective: A long flag with a separate value after a prefix does not hide the command from the guard
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `sudo --user me npx x`, `env --unset X npx x` and `xargs --max-args 1 npx x` are refused as `npx x` is, and the same forms of an allowed command are allowed
- The generated test writes these prefixes too

### Evidence

- job tier passed at f9a934fc; V001 pass, F1 fixed, F2 not-material; Windows and Linux CI with the initiative
- merge risk: medium (V001)

## J004

- Status: completed
- Size: M (it changes what the guard refuses, so false alarms are the risk)
- Objective: The guard reads a command inside a substitution in double quotes and in the text of `bash -c`
- Depends on: J003
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `echo "$(npx x)"` and `bash -c "npx x"` are refused as `npx x` is
- A text that only mentions a refused command is still allowed, such as a commit message, also one written with a heredoc inside `"$(cat <<'EOF' ...)"`
- Backticks, `eval`, `pwsh -Command`, `stdbuf` and `setsid` stay as they are, and the guide says so

### Evidence

- job tier passed at 11809486; V001 and V002 failed with F1 to F5, all fixed; V003 pass; Windows and Linux CI with the initiative
- merge risk: medium (V003)
