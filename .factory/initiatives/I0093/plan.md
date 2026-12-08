# I0093: Mechanical checks for attempt changed paths and record timestamps

Type: enhancement

Integration: per-job-pr

## Objective and authority

Apply the two I0092 plan proposals: guard the "Changed paths" label of attempt records (I0092 J002 V004 F11) and stop hand-written record timestamps from going unchecked (I0092 J003 V002). Operator 2026-12-08 ("Las dos propuestas"; J003 "si por favor" to the enforce mode I0079 left pending; J004 issue #3 with aliases accepted, "aceptamos como alias"; J005 initiative close reference, "J005 en I0093"; J006 and J007 coordinator record frictions, "metelas en I0093 como jobs"; J008 manifest staleness in the coordinator reference, "y el 4 corrigelo tambien"; J009 route guard, "deberia haber una guarda que valide lo configurado". Coordinator deviation 2026-12-08: J002-J007 workers ran as native Claude sonnet/medium instead of the standing Pi route; their records name the actual model and all pass independent review, so they are kept): starting grants the jobs and their merges after a passing review and green CI.

## Decisions

- Both checks apply only to records new in the change (`newRecord`), so existing records with a variant label or a late timestamp stay valid.

## J001

- Status: completed
- Size: S
- Objective: A new attempt record whose "Changed paths" field is missing or carries a variant label is refused by isswf-record-check, so the changed-path comparison can never be switched off silently.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A new attempt with `- Changed paths (complete):` or without the field gets a violation naming the template label; a new attempt with `- Changed paths:` behaves as today; existing records are unaffected; tests cover the three cases.

### Evidence

- V001 pass (S1 fixed), V002 delta pass; PR #7 merged as 071ecb4a after green CI run 48064252278

## J002

- Status: completed
- Size: S
- Objective: A new attempt or review record whose report or review timestamp lies in the future when checked is refused, and isswf-record-new fills the timestamp when it creates a record.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-record-check refuses a new record whose "Report timestamp and timezone" or "Review timestamp" is later than the check time plus a small stated tolerance; an unparsable value in a new record is refused; existing records are unaffected; isswf-record-new writes the creation time in UTC; tests cover these cases on Linux and Windows CI.

### Evidence

- V003 pass at 448e58a0 (V001, V002 resolved); PR #10 merged as 042d96e3 after green CI

## J003

- Status: completed
- Size: M
- Objective: A clone can switch the Engram/Codegraph non-use check from observe to enforce, so a coordinator or child that ends without calling a working, operator-confirmed tool is sent back once to use it; observe stays the default (completes the "enforce optional" acceptance of I0079 J004).
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `git config --local isswf.memoryUseMode` is `observe` (default, also absent or invalid) or `enforce`. In enforce on Claude Code, the Stop and SubagentStop hook returns a block with the same note at most once per session (coordinator) or per child, then lets the turn end; any fault fails open. Pi applies the same mode or names its host limit explicitly. Operations guide (en/es) and the setup skill describe the mode and that choosing enforce is the operator's per-clone choice; tests cover observe, enforce, once-only and fail-open.

### Evidence

- V003 pass at 6530e444; PR #9 merged as 73ecb9d8 after green CI

## J004

- Status: completed
- Size: S
- Objective: A plan `Type:` outside the supported set is explained, not just refused: the violation and isswf-status name the allowed values and the failing field and line, the coordinator skill lists the values, and `feature` and `chore` are accepted as aliases of `enhancement` and `maintenance` (issue #3).
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `invalid-plan-type` messages from the record check and isswf-status name `bug, enhancement, maintenance, research` and the aliases; isswf-status on an unparsable plan reports the parse error code and line instead of only `unreadable-or-unsafe-plan`; `Type: feature` and `Type: chore` parse as `enhancement` and `maintenance`; the coordinator skill's manual-plan rules and docs/durable-work.md list the values and aliases; tests cover each case.

### Evidence

- V001 pass (F1-F3 fixed, F4 not-material), V002 delta pass; PR #8 merged as 2a5fdec5 after green CI run 48066954263; issue #3 closed by the PR

## J005

- Status: completed
- Size: S
- Objective: The coordinator skill has a closing reference with the ordered initiative close procedure, so a coordinator closes the last job without searching the docs.
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `.agents/skills/isswf-coordinator/references/closing.md` lists the close steps in order for the initiative-branch and per-job-pr flows, linking the canonical sources; SKILL.md has a trigger line for it and integration.md points to it; check-docs and reference tests pass.

### Evidence

- V002 pass at 97c042db (V001 fail, F1-F5 fixed); PR #12 merged as e7e0e513 after green CI run 48105182034

## J006

- Status: completed
- Size: S
- Objective: The coordinator writes a review record from the reviewer report with one command, which fills the run line and the review time and refuses a malformed base line.
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-record-new` writes a V record from a report file or Claude agent transcript, adding `Run:` and the UTC review time when missing, and refuses a non-bare Base SHA or a missing template label without writing; tests and docs en/es cover it.

### Evidence

- V005 pass at ff33d58f (V001, V002 fail, corrected; V003 pass; V004, V005 merge deltas); PR #14 merged as a2b1e292 after green CI

## J007

- Status: completed
- Size: S
- Objective: A correction the coordinator applies itself is recorded under the coordinator role, and the coordinator reference states the inline-correction sequence.
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-record-new create --kind attempt --role coordinator` is accepted and the record check and snapshot read it; the coordinator reference lists the sequence (attempt with Review round, commit, delta review, review record, integration); tests and docs en/es cover it.

### Evidence

- V003 pass at 8d66628c (V001, V002 pass; budget raised after CI); PR #11 merged as a0d08c33 after green CI

## J008

- Status: completed
- Size: S
- Objective: The coordinator reference says to refresh the verification manifest when a change touches a file it derives from, before the commit guard refuses.
- Depends on: J005
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A coordinator reference names the manifest's `derivedFrom` files, the `isswf-verify --stale` step and committing the manifest with the change, linking the operations guide; check-docs and reference tests pass.

### Evidence

- V002 pass at 48bab5d8 (V001 fail, F1-F2 fixed); PR #13 merged as 889c24d5 after green CI

## J009

- Status: completed
- Size: M
- Objective: The configured Claude-to-Pi route for the worker and researcher is machine-readable and the dispatch guard refuses a native Claude dispatch that contradicts it.
- Depends on: None
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- With the route set to `pi-launch`, an `Agent` dispatch of the worker or researcher is refused with a message naming `isswf-pi-launch` and the setting; without it, behavior is unchanged; the launcher still runs both roles; this repository's selection file sets the route; setup records it; tests and docs en/es cover it.

### Evidence

- V004 pass at 1f1c88d4 with checks bound to the candidate (V001-V003 inconclusive, corrected; A004 coordinator correction); PR #15 merged as ec0b99e6 after green CI

## Proposals
