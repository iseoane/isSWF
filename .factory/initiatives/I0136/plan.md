# I0136: The worker tries the inputs and steps of its own change

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin and start of I0136. The [retrospective](../../retrospectives/2026-12-26-first-reviews-i0108-i0134.md) of the first reviews from I0108 to I0134 found that 25 of their 52 blocking defects are a check, guard or parser that judges some input wrongly, and that 4 are steps that fail when followed. The coordinator asked the operator whether to replace proposal P1 of I0135 by two rules for the worker, and to start I0136 with one small job, up to the merge into `main` on green CI. The operator answered "Ok". There is no release.
- Coordinator 2026-12-26: the start covers `.agents/roles/worker.md`, which `REVIEW.md` lists as a path that needs a person, because the question named the change and the merge.
- Coordinator 2026-12-26: the effect is measured later, over the 40 first reviews after the merge. The baseline is 16% of jobs with a blocking defect of kind A, B or E of the retrospective. The rule helped if 4 jobs or fewer have one.
- Operator 2026-12-26: retrospective skipped at close. The coordinator recommended skipping it, because it was one small job without corrections, and the operator answered "ok".

## Proposals

None.

## J001

- Status: completed
- Size: XS, two rules in one file that change no contract, permission or record format
- Objective: Before the handoff, the worker runs the inputs that its check must judge and follows the steps that its change writes
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- One rule for code that judges input replaces the two narrower rules of `worker.md` and keeps what they asked for.
- One rule asks the worker to follow the steps that the change writes, past each failure, and allows no action outside its assignment.
- Both rules hold for a project of any kind.

### Evidence

- Attempt [A001](jobs/J001/A001.md) and review [V001](jobs/J001/V001.md): pass at 375192e4b852f23d9c7eb8104b40f952e0b82d80, with one note that needs no change.
- The initiative tier passed at 40d5cd3341c0fa63b56588055adb55fcea05f39f (94 of 94); an earlier run there passed 93, with only a time budget over the limit under load.
- Pull request #126 merged as c47ad1c71dfba124f0b07aaff7ab1b0d7dabab3f, with green CI on Linux and Windows at 40d5cd3341c0fa63b56588055adb55fcea05f39f and on `main`: [close-verification.json](close-verification.json).
