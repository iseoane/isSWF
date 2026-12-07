# I0077: Fewer mid-work questions to the operator

Type: research

## Objective and authority

Find out why factory runs often stop mid-work to ask the operator questions that could have been settled before work started, and recommend changes. Operator request 2026-12-03 ("ok al job de investigacion"). Plan only; dispatch needs the operator's start.

## Decisions

- confirmed by operator 2026-12-03: "Acabemos las iniciativas arrancadas" — the coordinator runs the remaining jobs in dependency order without asking per job; stops only for product decisions, blockers, person-approval paths and merges.
- The researcher default moved from haiku/high to sonnet/high (PR #474) as a separate change; this research does not assume it fixes the problem.
- Include in scope a "stop the line" stage: research or triage ends before a worker starts when it finds an open decision, so questions arrive together at the start (source: poteto, "Loops You Can Trust").
- "Show me your work" artifacts (video, screenshots, traces) stay a per-project decision, not a factory default; out of scope here.

- Operator 2026-12-07: start I0077 now, before I0076 ("primero 77 y luego 76"); initiative-branch flow (default). I0080 is closed, so the J002/J004 blocker is lifted.
- Operator 2026-12-07 ("ok"): add J005 so the factory carries the no-technical-debt rule (factory default) and the coordinator-as-writer methodology rule; the session memories are removed once J005 integrates.
- Operator 2026-12-07: improvements the operator did not request (example: the misses ledger) were implemented as over-engineering; they must become proposals reminded to the operator, like the retrospective proposal at close, and be implemented only on the operator's decision, without blocking the requested work. Operator 2026-12-07 ("lo que pienses que puede ser mas util y sencillo"): coordinator chose detection at planning: each job objective and acceptance item traces to an operator request or is necessary for one; anything else goes to a plan `## Proposals` list, raised with the batched decisions before dispatch without blocking, and open proposals are reminded at initiative close. Added to J005 as brief r2.
- Operator 2026-12-07 ("lo que se identifique antes se habla, lo que salga durante el desarrollo que no sea necesario pero recomendable, se propone al cierre"): unrequested items found at planning are discussed before dispatch; items found during development that are recommendable but not necessary go to `## Proposals` and are proposed at the initiative close. Applies to J005 r2.

## J001

- Status: completed
- Objective: A research report classifies recent operator questions by cause and recommends where in the flow each avoidable kind should be settled.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None; operator accepted the recommendation 2026-12-03 ("ok al I0077"); follow-up jobs J002-J004.

### Acceptance

- Every `awaiting-human` question and mid-attempt operator question recorded in the sampled initiatives is classified as product decision, authorization, or answerable by investigating code or records, with its source.
- For the avoidable kind, the report names the stage that should have answered it and the cause observed (no research run, research model, brief prepared before research, or coordinator rule not applied).
- The report evaluates a pre-worker "stop the line" stage against the current coordinator flow and recommends S/M follow-up jobs, or none.

### Evidence

- A001 (researcher sonnet/high, run claude agent=a272a4b38f7dd474b): partial; register of 10 mid-attempt items, 3 avoidable by brief grounding, recommends J-A/J-B/J-C, no mandatory research stage. Report: jobs/J001/research-report.md.

## J002

- Status: completed
- Size: S
- Objective: Briefs ground each code-dependent acceptance assumption with a path:line read or list it under Pending decisions, and decisions surfaced by research or a probe reach the operator together before a writer starts.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator skill and job-brief template require a cited path:line or a Pending decisions entry for every acceptance assumption that depends on current code or Git behaviour.
- Reclassify after research tells the coordinator to batch open decisions to the operator, with a recommended option, before writer dispatch.
- Folded from J004: the coordinator skill requires recording the exact question, options and answer in the plan Decisions or the job's record when it asks, even if answered in the same turn.

### Evidence

- V004 pass at 82924152; job verify pass at 82924152; J004 folded into J002

## J003

- Status: completed
- Size: S
- Objective: The dispatch guard notes, in observe mode, when a brief's scope names paths REVIEW.md marks as needing a person or a HIGH-risk brief carries the one-round correction budget.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A dispatch whose brief scope matches a REVIEW.md person-approval path, or is HIGH risk with one correction round, produces a note and is not refused.
- Tests cover both notes and a clean brief on Linux and Windows path forms; Pi and Claude dispatch paths are considered.

### Evidence

- PR #477 opened at cbb37dcb after V003 pass at candidate eb7d0fca; V003-F1/F2 not material.
- Merged as PR #477 (ac5a6c8a) on operator approval 2026-12-04.

## J004

- Status: completed
- Size: S
- Objective: When the coordinator asks the operator a question, the exact question is recorded in the plan or brief even if answered in the same turn.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J004/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator skill requires recording the exact question, options and answer in the plan Decisions or the job's record when it asks.

### Evidence

- Folded into J002: SKILL.md:32 records the exact question, evidence and options and the answer; J002 V004 pass at 82924152, merged into initiative/I0077.

## J005

- Status: completed
- Size: S
- Objective: The factory itself applies two coordinator rules the operator held only in session memory: review suggestions are fixed in the job, not parked (no technical debt), and a coordinator that writes instead of delegating first loads the worker methodology.
- Depends on: None
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Coordinator guidance on finding resolutions: a suggestion or blocking finding is fixed in a correction round; `known-limit` only for a condition outside the job's scope, naming a job planned because an operator request needs the fix or else a `## Proposals` entry; `not-material` and the existing proportionality rule for extremely unlikely cases stay. Factory default, not a project setting.
- Coordinator dispatch guidance: before writing a change itself, the coordinator reads `.agents/roles/worker.md` and the references the change triggers, says upfront that it writes instead of delegating and why, and records the application in its attempt.
- (r2) Unrequested scope: when planning, every job objective and acceptance item traces to an operator request or is necessary for one; anything else goes to a plan `## Proposals` list, shown to the operator with the batched decisions before dispatch without blocking work, and open proposals are reminded at initiative close next to the retrospective proposal. Nothing in `## Proposals` is implemented without the operator's decision.

### Evidence

- V001 fail, V002 pass at a5fe6d89; merged into initiative/I0077 at 9d3cc711; initiative PR #511 merged at 980bbcf5
