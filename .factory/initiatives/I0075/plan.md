# I0075: Stricter job sizing and Windows worker continuation

Type: enhancement

## Objective and authority

Close issues #472 (no L job dispatched whole; M+ split too) and #473 (verify Agent-tool worker continuation with SendMessage on Windows). Operator request 2026-12-02 ("ok crea el plan para todas las issues") after triage. Plan only; dispatch needs the operator's start.

## Decisions

- confirmed by operator 2026-12-03: "Acabemos las iniciativas arrancadas" — the coordinator runs the remaining jobs in dependency order without asking per job; stops only for product decisions, blockers, person-approval paths and merges.
- Coordinator recommendation: J001 and J002 touch disjoint files and can run in parallel.
- Coordinator recommendation: J001 keeps a narrow escape only as an explicit operator decision recorded in the plan, as #472 allows.

## J001

- Status: completed
- Objective: The planning rules no longer let an L job, or an M close to L, reach dispatch whole.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None; merged in PR #475 (1352268a) after CI passed on bae28163, operator merge approval 2026-12-03.

### Acceptance

- `planning.md`, the coordinator skill and the planner role say every L and M+ job is split into independently useful S/M parts.
- Keeping one whole is allowed only by an explicit operator decision recorded in the plan.
- A stale-statement entry covers the removed sentence; Spanish mirrors match.

### Evidence

- 2026-12-03: A001 complete at bae28163; PR #475; isswf-verify job tier 0 failures (3 s) after locked lint install

## J002

- Status: completed
- Objective: The Claude Code host guide records observed SendMessage continuation behavior on Windows with the current Claude Code version.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None; merged in PR #496 (fd3186d8) after CI passed on 088c1380 and review V002 passed.

### Acceptance

- Live, completed, TaskStop-ped exited and user-cancelled children each observed on Windows with the exact agent ID, version and date.
- `.agents/hosts/claude-code.md` states what is supported and what the coordinator does otherwise; unverified cases stay blocked.

### Evidence

- 2026-12-06: Windows 11, Claude Code 2.1.337: live, completed, TaskStop-ped and user-cancelled children observed (A001); V001 fail, A002 correction, V002 pass on 7ab69855; PR #496; check-docs 0.7 s, host-portability 1.4 s, verify job 8.6 s, verify initiative 7 min 13 s (check-quality from CI run 47621463910 on an identical tree).
