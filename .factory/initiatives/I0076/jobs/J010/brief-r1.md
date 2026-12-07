# Job brief J010 / r1

## Identity and authorization

- Source: operator 2026-12-07 ("Esos 3 errores en hooks no deberíamos arreglarlos?", then "010"): fix the three `claude plugin test` failures present at the base, as job J010 of I0076.
- Authorization: started; merge into `initiative/I0076` after a passing review and green checks. Risk MEDIUM: two failures are in push integration-gate tests. If the cause is in gate, guard, permission or authority code rather than in the test doubles, stop and report it with evidence; that code is operator-reserved.
- Target base: `initiative/I0076`; checkpoint is the main commit that starts this job.

## Objective

See the J010 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `hooks/register.test.tsx` failures, all three failing on main as well:
  - `a push of commits no review covers is refused in enforce mode and noted in observe mode` and `an observe-mode push of unreviewed commits runs and carries the gate note`: they expect `Unreviewed commits: 2222222` and receive no deny or note. The live gate does print that note on real pushes, so check first whether the test host (`pushHost`, its `answer` git stubs, stamp and fs stubs) drifted from the commands the gate runs today.
  - `a touched started initiative gets a card; touched unopened ones stay grouped (C:\p)`: the Windows-path variant gets an unexpected card list. Find whether the pane mishandles Windows paths (a product defect to fix in the pane) or the test double does.
  - Use `isswf-debug`: reproduce, find the cause per failure (git history of the test and of the code it drives), then fix at the cause. Do not weaken assertions to pass.
- Out: other tests; changes to gate, guard or authority behavior (report instead).

## Checks

- `claude plugin test .` (all pass), `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times and each failure's cause in the attempt record.
