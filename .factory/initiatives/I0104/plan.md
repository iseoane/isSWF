# I0104: Retrospective I0103 proposals P1-P11

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-15: prepared from `.factory/retrospectives/2026-12-15-i0103-partial.md` P1-P6, all accepted by the operator ("Todas"); operator "Adelante con lo que puedas". Not started: starts after I0103 closes, because J001-J003 and J005-J006 touch `isswf dispatch` and `isswf-review-prepare`, which I0103 J008 may still change. Briefs r1 prepared 2026-12-15 (operator "Prepara ya") on base 2159ed1a; r2 if I0103 changes their paths.

- 2026-12-15: Operator: methodology resources (design/verification principles, E2E) were missed in J009 briefs; "que no vuelva a ocurrir… que los consideres". Added J007: brief commit check requires every trigger-table resource to be marked selected or not selected with a reason. Applied by hand meanwhile (I0103 J008 r2, I0104 briefs).

- 2026-12-15: The I0058 unread-methodology check (tools/isswf-record-check.mjs) stopped firing because dispatched attempt records carry no `Run:` line (I0103 1/36) and the error is swallowed. Operator approved widening J007 ("Si actualiza"): dispatch provides the Run identity, a missing transcript is reported visibly, a stub-acpx test proves the note fires. J007 size S→M.

- 2026-12-16: I0103 closed (main 0b1e69ff, close 78c5b695). Operator accepted P7-P11 of `.factory/retrospectives/2026-12-16-i0103.md` ("si"): J008 to J012 added, prepared and not started. J012 is the only job that matters on Windows alone; J008 also needs Windows times for its rows.
- 2026-12-16: the J001 to J007 briefs name the base 2159ed1a. I0103 J008 changed `tools/isswf-dispatch-core.mjs` and other included paths afterwards, so each brief is checked against main and revised (r2) before its dispatch. J001 r2 also covers shortened template labels and a preface on the heading line (`.factory/retrospectives/2026-12-16-i0103.md` F10).

- 2026-12-16: Operator ("sí, añádelo a I0104"): J013 added, so retrospectives count as records. Prepared and not started. It relaxes a gate, so it needs an independent review.
- 2026-12-16: Asked about the four I0103 plan proposals that were still open. Operator: "timeout OK": the dispatch timeout during acpx startup on Windows (I0103 J008 A001, unresolved item b) is accepted as work for I0104; its job and brief are still to be prepared. The operator asked for the justification of the other three before deciding: removing Bash from the Claude read-only launches, the `.agents/` Read rule for the Claude researcher and planner, and the initiative-tier stamp when a test is retired.

## J001

- Status: pending
- Size: M
- Objective: Review records are filled from the dispatch result
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- A command writes the V record from a dispatch `out.json`: `Run:` line from the session id, timestamp from startedAt, round and prior reviews from the latest attempt's `Review round`, report from finalText; finding resolutions stay a required stub. The record commits on the first try for a normal review; tests without model calls.

## J002

- Status: pending
- Size: S
- Objective: Dispatch reads the model selection from the primary checkout
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- `isswf dispatch` run from a job worktree uses the primary checkout's `dispatch-selection.json` (or an explicit `--selection`), so a model change on main applies without editing the worktree; tests for both paths and Windows path forms.

## J003

- Status: pending
- Size: M
- Objective: Review preparation replays the recorded RED and GREEN
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- `isswf-review-prepare` runs the attempt's recorded RED and GREEN commands at their commits in detached, bounded worktrees and adds the results to review-checks; a missing or unreproducible pair is reported, not hidden; tests.

## J004

- Status: pending
- Size: S
- Objective: Coordinator sizing rule for dispatch and host-boundary jobs
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- The coordinator's sizing guidance says a job changing dispatch or guards together with a host boundary is at least M with three correction cycles; en/es guides; check-docs passes.

## J005

- Status: pending
- Size: S
- Objective: A dispatch that ends on a refused tool reports its own status
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- When acpx exits 5 with a non-empty final text, `isswf dispatch` reports a distinct status (for example `finished-with-refusal`) instead of `failed`, keeping the exit code visible; tests.

## J006

- Status: pending
- Size: XS
- Objective: Worker timeout follows the brief size
- Depends on: J002
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- The default worker timeout is 60 minutes for M and larger briefs (30 for S and XS), overridable with `--timeout-ms`; tests.

## J007

- Status: pending
- Size: M
- Objective: Every brief considers every methodology resource, checked at commit; the unread-methodology check fires again for dispatched runs
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: Revise the brief on main if needed, then dispatch after the operator starts I0104.

### Acceptance

- The job-brief template's `Methodology considered` lists every resource of the coordinator skill's optional methodology triggers table, each `selected` or `not selected: <reason>`; a commit that adds or changes a brief is refused when a resource is missing or has no reason, naming it; the resource list is read from the skill's table (single source); tests; en/es guides.

## J008

- Status: pending
- Size: M
- Objective: Every CI test has a local check row or a written exemption
- Depends on: None
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after the operator starts I0104.

### Acceptance

- Each test that `.github/workflows/quality.yml` runs is run by a row of `.factory/verification.json` with its platforms, or is listed as exempt with a reason (including the tests only `check-quality` runs, which Windows does not get); a test fails when a workflow test has neither; the ten tests of finding F1 are resolved; `windows-identity-failure` names the platforms it applies to.

## J009

- Status: pending
- Size: M
- Objective: Shell guards check a commit whose directory is a variable
- Depends on: None
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after the operator starts I0104.

### Acceptance

- The guards resolve a literal assignment made earlier in the same command (`R=C:/x; cd $R && git commit`), so the plan, record and branch guards check that commit; a `git commit` whose directory stays unresolved is refused when the session checkout has staged initiative records, naming the literal-path form; other commands keep their current behavior; negative tests cover quoted, reassigned and computed values.

## J010

- Status: pending
- Size: S
- Objective: Closing the last job writes its evidence under that job
- Depends on: None
- Brief: [brief-r1.md](jobs/J010/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after the operator starts I0104.

### Acceptance

- In the plan editor and the plan parser, a job section ends at the next level-2 heading, whatever it is; closing the last job of a plan followed by `## Proposals` puts the evidence under the job; text under another section never counts as job evidence; every existing plan in the repository still parses, or the ones that do not are listed and fixed.

## J011

- Status: pending
- Size: M
- Objective: The stamp gate accepts code that is already stamped
- Depends on: None
- Brief: [brief-r1.md](jobs/J011/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after the operator starts I0104.

### Acceptance

- A commit whose files outside the initiatives directory are identical to those of a stamped commit needs no new stamp; any other difference, including a file mode or a deletion, still needs one; `isswf-integrate` and the push gate use the same lookup; negative tests cover each difference.

## J012

- Status: pending
- Size: XS
- Objective: Windows local checks see the variable as PowerShell spells it
- Depends on: None
- Brief: [brief-r1.md](jobs/J012/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after the operator starts I0104.

### Acceptance

- On Windows, `isswf-verify` starts its checks with the variable spelled `Path` and no second spelling; other platforms are unchanged; a test covers it.

## J013

- Status: pending
- Size: S
- Objective: Retrospectives count as records
- Depends on: J011
- Brief: [brief-r1.md](jobs/J013/brief-r1.md)
- Blocker: None.
- Next step: Dispatch after J011 closes and the operator starts I0104.

### Acceptance

- A commit that changes only `<state>/initiatives/` and `<state>/retrospectives/*.md` is records-only for the records push guard, the integration gate and the CI path rules: it goes to the base under the existing records-only grant, needs no stamp, and starts no heavy CI job; any other path in the commit, another file type in `retrospectives/`, a `..` segment or a rename from or to another path keeps the current behavior; the retrospective procedure and the en/es guides say so; negative tests cover each refusal.
