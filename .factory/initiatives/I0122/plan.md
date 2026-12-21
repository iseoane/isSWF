# I0122: Review preparation runs the replay and says when checks did not run

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-21: Created from proposals P1 and P2 of the I0121 retrospective (`.factory/retrospectives/2026-12-21-i0121.md`), which the operator accepted ("Ok y ok"). Asked where to put them, with a small initiative before I0111 as the recommendation, the operator answered "Si iniciativa pequeña". It runs before I0111, after the operator restarts and updates Claude Code. The jobs run one at a time, because both change `tools/isswf-review-prepare.mjs` and its test.

## J001

- Status: pending
- Size: S, install source of the replay
- Objective: The RED/GREEN replay of `isswf-review-prepare` uses the review worktree's locked install when its lockfile is the candidate's, so an initiative that changes a lock keeps its automatic replay
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief.

### Acceptance

- With a review worktree whose install matches the candidate's lock, and a project checkout whose lock differs, the replay runs its pairs instead of ending as `deps-lock-differs`. Today `runReplays` always receives `installSource: target.root`. Without such an install the refusal stays, no other install is linked, and its text names a checkout where `npm ci` helps. Tests cover both cases on Linux and Windows.

### Evidence

- Pending.

## J002

- Status: pending
- Size: XS, preparation warning
- Objective: `isswf-review-prepare` warns the coordinator when the brief checks were skipped because the checkout was not at the candidate or not clean, also when no `--worktree` was given
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief after J001.

### Acceptance

- A preparation without `--worktree` whose brief checks were all skipped for the checkout prints a warning, in the result and on stderr, that names the reason and tells the coordinator to use `--worktree`. The existing test that expects no warning without `--worktree` changes with this behavior. A preparation whose checks ran prints no such warning. The guides describe it in both languages where they describe the current warning.

### Evidence

- Pending.

## Proposals

- None.
