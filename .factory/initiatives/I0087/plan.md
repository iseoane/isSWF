# I0087: Normal merges instead of squash

Type: enhancement
Integration: initiative-branch

## Objective and authority

Pull requests the factory merges keep their commits: `isswf-integrate` and the documented merge commands use a merge commit, not `--squash`, so reviewed candidates stay in main's history and miss detection (revert, uncovered-commit) can measure every job (I0081 J003 F6). Operator request 2026-12-06 ("Por una parte iniciativa para que los merge sean normales y no squash"). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06 ("Haría 87 y 89 y luego la retro"): start now under the initiative-branch flow; starting grants the job and its merges after a passing review and green CI.
- Operator 2026-12-06: merges are normal merge commits, never squash.
- Existing squash-merged history stays as is; the acceptance report keeps reporting those jobs as unmeasured.

## J001

- Status: in-progress
- Objective: `isswf-integrate integrate --pr` merges with a merge commit and its merge detection still works; guides en/es and examples name the merge commit; nothing in tools or guides still prescribes `--squash`.
- Size: S
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Pi worker on brief r1.

### Acceptance

- Tests show the per-job PR path calls a merge commit, and a merged PR's head is an ancestor of main afterwards
- `docs/en|es/operations.md` describe the merge commit; no tool or guide prescribes `--squash`
- Linux and Windows paths are considered; Pi and Claude Code use the same command

### Evidence

- None.
