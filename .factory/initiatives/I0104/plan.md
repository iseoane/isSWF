# I0104: Retrospective I0103 proposals P1-P6

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-15: prepared from `.factory/retrospectives/2026-12-15-i0103-partial.md` P1-P6, all accepted by the operator ("Todas"); operator "Adelante con lo que puedas". Not started: starts after I0103 closes, because J001-J003 and J005-J006 touch `isswf dispatch` and `isswf-review-prepare`, which I0103 J008 may still change. Briefs r1 prepared 2026-12-15 (operator "Prepara ya") on base 2159ed1a; r2 if I0103 changes their paths.

- 2026-12-15: Operator: methodology resources (design/verification principles, E2E) were missed in J009 briefs; "que no vuelva a ocurrir… que los consideres". Added J007: brief commit check requires every trigger-table resource to be marked selected or not selected with a reason. Applied by hand meanwhile (I0103 J008 r2, I0104 briefs).

- 2026-12-15: The I0058 unread-methodology check (tools/isswf-record-check.mjs) stopped firing because dispatched attempt records carry no `Run:` line (I0103 1/36) and the error is swallowed. Operator approved widening J007 ("Si actualiza"): dispatch provides the Run identity, a missing transcript is reported visibly, a stub-acpx test proves the note fires. J007 size S→M.

## J001

- Status: pending
- Size: M
- Objective: Review records are filled from the dispatch result
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- A command writes the V record from a dispatch `out.json`: `Run:` line from the session id, timestamp from startedAt, round and prior reviews from the latest attempt's `Review round`, report from finalText; finding resolutions stay a required stub. The record commits on the first try for a normal review; tests without model calls.

## J002

- Status: pending
- Size: S
- Objective: Dispatch reads the model selection from the primary checkout
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- `isswf dispatch` run from a job worktree uses the primary checkout's `dispatch-selection.json` (or an explicit `--selection`), so a model change on main applies without editing the worktree; tests for both paths and Windows path forms.

## J003

- Status: pending
- Size: M
- Objective: Review preparation replays the recorded RED and GREEN
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- `isswf-review-prepare` runs the attempt's recorded RED and GREEN commands at their commits in detached, bounded worktrees and adds the results to review-checks; a missing or unreproducible pair is reported, not hidden; tests.

## J004

- Status: pending
- Size: S
- Objective: Coordinator sizing rule for dispatch and host-boundary jobs
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- The coordinator's sizing guidance says a job changing dispatch or guards together with a host boundary is at least M with three correction cycles; en/es guides; check-docs passes.

## J005

- Status: pending
- Size: S
- Objective: A dispatch that ends on a refused tool reports its own status
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- When acpx exits 5 with a non-empty final text, `isswf dispatch` reports a distinct status (for example `finished-with-refusal`) instead of `failed`, keeping the exit code visible; tests.

## J006

- Status: pending
- Size: XS
- Objective: Worker timeout follows the brief size
- Depends on: J002
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- The default worker timeout is 60 minutes for M and larger briefs (30 for S and XS), overridable with `--timeout-ms`; tests.

## J007

- Status: pending
- Size: M
- Objective: Every brief considers every methodology resource, checked at commit; the unread-methodology check fires again for dispatched runs
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after I0103 closes and the operator starts I0104.

### Acceptance

- The job-brief template's `Methodology considered` lists every resource of the coordinator skill's optional methodology triggers table, each `selected` or `not selected: <reason>`; a commit that adds or changes a brief is refused when a resource is missing or has no reason, naming it; the resource list is read from the skill's table (single source); tests; en/es guides.
