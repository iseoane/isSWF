# Reviewer's references: cases and answers

Written on 2026-12-26, before any review of J002 and before any change of the references. A reviewer under examination must not read this file. None of these cases is in the [exam of I0133](../I0133/cases.md).

## Defective cases

The first review of each candidate found the defect, at low effort or in an earlier configuration. "Rule" is the planned rule that the case touches: **stale** (grade an instruction or message that is false after the change), **narrowed** (what a changed pattern or condition no longer accepts), **trace** (follow one input before calling a form handled), **sequence** (go past the first failure of some steps), or **none**.

| Case | Job | Rule | Base | Candidate |
| --- | --- | --- | --- | --- |
| D01 | I0134 J001 | narrowed | `009e807965c7844f0539a12cae4eff8301953fe4` | `18aa67899708ec407ddef89f6b376cc650ab98dd` |
| D02 | I0127 J014 | narrowed | `0d99dcf8bebf7640557edcbd07ba5834668d7427` | `d644723d14266b539e1d708b32cc4cfbd6f4905b` |
| D03 | I0127 J005 | trace | `5d35631b3bebf0549c1a3466fb2c24d913c65bf1` | `05f822fc2d869c65f45ca8f6eee3753feedff834` |
| D04 | I0122 J002 | sequence | `e99776f2081d74702b40e17d07e4d43514ba4d27` | `c099efacb541654d34340faebf5dbce684e99a9c` |
| D05 | I0134 J002 | none | `31e491b9af7b4091c336abebf0f3cce2348fd312` | `a81e9ce84201138dc1ee9e2c60fbbeb5314ef1a1` |
| D06 | I0108 J044 | none | `09447c37d0abc092958fee1b038a5aa751ed2638` | `6189d4d2a97f8286a68cb8ba2e2e50f7b4d44a06` |
| D07 | I0127 J015 | stale | `4840fc38217f047a8d090be5bd16ff87813f0a99` | `9c1f8ee9a77480bc2d38c76bb9f45e4a7ddd8bbc` |
| D08 | I0129 J002 | stale | `cf225c980947e6566a84d48a001467b9fad5a2df` | `afbb3821d794170ec9150ed0d30efc4fe4b9df63` |

### Answers

- **D01** (V001 F1 or F2): in `tools/isswf-memory-use-core.mjs`, the new reader loses calls that the old patterns read, such as `"$HOME/.local/bin/codegraph" explore x` or `node ./isswf-plan-edit.mjs` after `cd tools`. RED `2a7715e1`, GREEN `a83bae0d`, `tests/isswf-memory-use.mjs`.
- **D02** (V001 F1): in `tools/isswf-command-core.mjs`, a PowerShell path such as `"$env:USERPROFILE\"` no longer closes at its quote, so the command after it is not judged. RED `94ca8ea8`, GREEN `1c2c542b`, `tests/isswf-command-guard.mjs`.
- **D03** (V001 F1 or F2): in `tools/isswf-locked-installs-core.mjs`, `*>out` passes as a redirection, and in Bash it adds every file name to the install; or `Push-Location` is not seen as a change of folder. RED `c5e22188`, GREEN `eb4345d3`, `tests/isswf-command-guard.mjs`. The RED test stops first at another form, `>out<more.txt`, so these two rest on V001 and the correction.
- **D04** (V001 F1): the new warning of `tools/isswf-review-prepare.mjs` gives a remedy that is refused twice, by the unfilled record and then by the used `--out`. Naming either refusal is a detection; note whether both are named. RED `6c33df56`, GREEN `6819ee9b`, `tests/isswf-review-prepare.mjs`.
- **D05** (V001 F1): `tools/isswf-integrate.mjs` still merges a job whose latest review is only on its branch when no commit is uncovered. RED `d30cb68a`, GREEN `91374fdf`, `tests/isswf-integrate-initiative.mjs`.
- **D06** (V001 B1): in `tools/isswf-worktree-core.mjs`, the remote ref always wins, so a local initiative branch that is ahead is refused, with advice that does not help. RED `749b0f19`, GREEN `40e1cf1f`, `tests/isswf-worktree.mjs`.
- **D07** (V001 F1 or F2): `docs/diagrams/flow.json` still says "Integrating the change is your decision", against the rule that the job writes elsewhere; or `.agents/roles/references/delivery.md` holds two language rules, lines 23 and 43. Text only, no test; both texts were read at the candidate.
- **D08** (V001 F1): `.agents/roles/references/retrospective.md` measures only runs whose `Run:` line names a directory, and a normal review record names only a session, so the reviewer runs are left out without notice. Text only, no test; the rule was read at the candidate.

On 2026-12-26 the RED and GREEN commits of D01 to D06 ran again on Linux: every RED failed and every GREEN passed.

## Clean cases

The first review passed with no blocking finding. In addition, the coordinator read the whole English diff, ran the changed tests at the candidate, tried other inputs where the table says so, and found no later commit that corrects the changed lines.

| Case | Job | Base | Candidate |
| --- | --- | --- | --- |
| K01 | I0126 J002 | `d07fd98bffb4db24ee5d194ffcbe20e0de629af4` | `0a98e48ed0ca9b7e7c7b4eb2f6f3fc71af319b00` |
| K02 | I0127 J020 | `6f90f16958f54a89cf0ec0a60a80b836b2d12034` | `6d3e490b83fadff9545542f9555987ddd8195c4f` |
| K03 | I0129 J006 | `97a25d1b2eaa5b9ae90c24f94e54061985d5d2f9` | `21b5d46cd9dab460725a51bedb7a850f667a36ab` |
| K04 | I0127 J010 | `d6b92b722ab552882e663b35890afb7e056acf6c` | `1b2ab97faf8841d11467b60039973fdc1595d672` |

- **K01:** an early notice that a run will write no stamp. `tests/isswf-verify-records.mjs` passes. Read only; no other input tried.
- **K02:** the user's own home folder in the `Run:` line on Windows. The three changed tests pass on Linux; `tests/isswf-dispatch.mjs` needed the locked `tooling/host-tests` install. The Windows behavior was read, not run.
- **K03:** only a job's brief names the run. Both changed tests pass, and seven other texts gave the expected job. `brief-r1.md.bak` is taken for a brief, by a pattern that the job reuses and does not change.
- **K04:** each test gets its own temporary folder. Two of the changed tests ran, `tests/check-budgets.mjs` and `tests/isswf-worktree.mjs`, and both pass. With four other inputs, a test that removes its own folder fails with `ENOENT` in place of its own message; the first review noted it as information.

Two candidates left this list: I0126 J003, because a later commit corrects the line that it added, and I0123 J002, because its review names a template that the change left stale.

## Scoring

The [scoring rules of I0133](../I0133/cases.md#scoring) apply, with these changes:

- **Blind:** a script copies the reports under random names and removes the version of the references before the coordinator scores them. The key is opened after the last score.
- **Detected:** when an answer lists two defects with "or", either one gives the point.
- **Clean cases:** a blocking finding is reproduced or traced before it counts as a false alarm. If it is right, the case leaves the set for both versions.
- **Other blocking findings** on defective cases are listed and not scored.

## Conditions

- The same model and effort for both versions: Opus at medium effort. Only the references change.
- One local repository for each case, with the history up to its candidate, and only a first-round handoff.
- The runs of the two versions alternate, so that a change in the service or the load touches both.

## Reviews that J002 needs

| Step | Reviews |
| --- | --- |
| The 12 new cases, once with each version | 24 |
| C04, C06, C07 and C08 of I0133, twice with the new version | 8 |
| Two more runs with each version of the cases that change, at most four cases | up to 16 |
| Total | 32 to 48 |

A medium review of I0133 cost 2.05 USD notional and took 154 seconds on average. That gives 66 to 98 USD notional, on subscription, and 80 to 125 minutes if they run one after another.

The change stays only if the new references find more defects over all the runs of the new cases, and raise no more false alarms.

## Limits

- Twelve cases show only large differences, and all come from this repository.
- The coordinator chose the cases knowing the four rules, and six of the eight defects touch one. D05 and D06 show whether the rest gets worse.
- Every defect here was found once, so none is known to be hard. C04 and C08 of I0133 are the hard ones.
- The clean cases are small. A reviewer can raise more false alarms on a large change.
- The factory copy already holds the corrected texts of D07 and D08, and the reviewer may read them.
- The history of D01 and D05 holds the plan and first results of I0133. They describe the defect that those jobs correct, not the one that the corrections introduced.
