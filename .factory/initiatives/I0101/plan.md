# I0101: I0100 retrospective follow-ups

Type: enhancement

Integration: per-job-pr

## Decisions

- 2026-12-13: operator approved I0100 retrospective P1-P4 ("Los 4") and, asked whether to create I0101 with one job per proposal, per-job-pr and no release, answered "Adelante": J001 = P1, J002 = P2, J003 = P3, J004 = P4; grants J001-J004 under the initiative-start rule.
- 2026-12-13: J001 and J002 are S and go to the `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs`; J003 and J004 are XS prose, implemented by the coordinator inline (dispatch.md "Write a change yourself"). Reviews run on the `pi` reviewer selection. J001 also records the operator decisions in the I0100 retrospective.
- 2026-12-13 21:46 local: the Pi reviewer route hit the Codex usage limit (J004 V002 launch failed, no-successful-terminal). Operator: resume the reviews in 2 hours; a session-only reminder is set for 23:47 local.
- 2026-12-14: J004 used its three review rounds (V003 F1: two hex tokens in one window, the first wins). Asked: extra round with simplified wording, accept as known limit, or drop J004. Operator: "Ronda extra simplificada": the guide states only that the skeleton's full SHA must be the first SHA after "checkpoint" and "base" in the task and that the task carries no other SHA; one more delta review (V004).
- 2026-12-14: J002 used its three review rounds; V003 blocks only on the A002 correction having no separate RED commit (mutation evidence retained in A003). Asked: authorize the method exception and integrate, or redo with a real RED. Operator: "Autorizo la excepción": recorded as an operator-authorized known limit; J002 integrates after CI on its reviewed head.
- 2026-12-13: P3 is partly documented already (`.agents/skills/isswf-coordinator/references/dispatch.md` "Parallel jobs" installs the quality tools in a new worktree); J003 makes that step apply to every new job worktree, not only parallel batches.

## J001

- Status: in-progress
- Size: S
- Objective: isswf-review-prepare refuses when the job's existing records fail the record check
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Worker implements, then review round 1.

### Acceptance

- `isswf-review-prepare prepare` runs the record check with `--base <target base>` over the job's existing attempt and review records before it creates the review record, and refuses naming the file and violation when any fails; covered by tests.

### Evidence

- None yet.

## J002

- Status: completed
- Size: S
- Objective: isswf-pi-launch refuses a task that contains an isSWF tool refusal line
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A task whose text contains `{"ok":false,"code":` is refused before Pi starts, with a code and the line number; a task without it launches as before; covered by tests.

### Evidence

- None yet.
- PR #62 merged, CI green on the head

## J003

- Status: completed
- Size: XS
- Objective: Every new job worktree gets the quality tools before dispatch
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator's dispatch reference says once that, in this repository, the coordinator runs `npm ci --prefix tooling/quality --ignore-scripts` in each new job worktree before dispatch, for single and parallel jobs alike.

### Evidence

- None yet.
- PR #61 merged, CI green on the head

## J004

- Status: in-progress
- Size: XS
- Objective: The Pi host guide gives a worker task skeleton that passes the dispatch guard
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: Coordinator edits inline, then review round 1.

### Acceptance

- `.agents/hosts/pi.md` shows a task skeleton with the `checkout:`, `branch:`, document-input checkpoint and target base lines, says the brief must be committed in the worktree at the checkpoint, and warns against other SHAs after the word "base".

### Evidence

- None yet.
