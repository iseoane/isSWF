# I0134: Correct two judgments that the reviewer exam showed to be wrong

Type: bug

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin and start of I0134. The first round of the reviewer exam (I0133) found two real defects in candidates that were taken for clean, C09 and C10. The coordinator proposed to correct C09 and to check first whether C10 can cause a wrong merge, and the operator answered "2 si arregla". This starts both jobs up to the merge into `main` on green CI, with no release.
- Coordinator 2026-12-26: C10 is confirmed. In a test repository, `isswf-integrate integrate` merged and closed a job whose correction had its review only on the job branch, and it read the merge risk of the older review on the base. J002 therefore goes on.
- Coordinator 2026-12-26: J001 uses the command reader that the guards already use, `tokenize`, instead of a longer pattern. The same change covers the shell call of `codegraph`, which has the same defect with a second line.
- Coordinator 2026-12-26: V001 of J001 found that the first version loses command forms that the old patterns read. Brief r2 lets the shared reader give a caller the quoted texts that it hides, only when the caller asks; the guards read as before. The scope and the budgets do not grow.
- Coordinator 2026-12-26: retrospective skipped at close (no answer). The operator started I0135 before the offer was made, and can still ask for one.

## Proposals

None.

## J001

- Status: completed
- Size: S, one reader of shell commands in one module
- Objective: The memory-use check recognizes a plan edit made with `isswf-plan-edit.mjs` in the usual forms of a shell command, and nothing that only names that file
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The script is recognized on a later line, behind an assignment and with a variable in its path.
- A test file of the same name, a syntax check and a quoted text are not a plan edit.
- The same holds for a `codegraph` call on a later line.

### Evidence

None.
- V002 pass at ed02ef081b14d2a4dfaa833a83c69d9de03725b1; job tier clean at 95d48966fb6b43bc1e0228c7e56c963dec46a420 (58 passed); the memory-use check reads shell commands with the reader of the shell guard
- merge risk: medium (V002)

## J002

- Status: completed
- Size: S, one rule of the coverage core
- Objective: A job of an initiative branch merges only when its reviews on the base branch cover it
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `integrate` refuses a job whose last correction is reviewed only on its branch, and says which records to publish.
- The same job integrates once that review is on the base branch.
- A push of a branch that carries its own reviews is still judged by them.

### Evidence

- Review V001 failed with one blocking finding, which was corrected; V002 passes at 453a10513e4a98b2f97e29f1da1a9f9c959be853. The initiative tier passed at a304c259d47e14488c276e3de203a2f3965aff4a (94 of 94); an earlier run there passed 93, with only time budgets over the limit under load.
- Pull request #124 merged as b2bd99290b410c70a3cfdce4f74570899149cc9e, with green CI on Linux and Windows at a304c259d47e14488c276e3de203a2f3965aff4a (run 51936137163).
- Close verification: the CI run 51937087498 at b2bd99290b410c70a3cfdce4f74570899149cc9e.
- merge risk: medium (V002)
