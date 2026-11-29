# I0070: Director: one operator session across isSWF projects

Type: enhancement

## Objective and authority

From one session the operator works with a director that sees every isSWF project on the machine and hands work to each project's own coordinator, which keeps running in that project's checkout under its own setup and guards. Operator request 2026-11-28 ("director me parece bien ... nueva iniciativa!") after the analysis of https://www.aihero.dev/the-home-repo-pattern. Preparation only: no job starts without an explicit operator start.

## Decisions

- confirmed by operator: the role is named "director" (same word in English and Spanish); J002 adds it to `GLOSSARY.md` and `GLOSSARY.es.md`.
- Coordinator recommendation, accepted with the initiative: the director grants nothing. Authority stays per project and with the operator; the director only relays what the operator grants in its session.
- Coordinator recommendation: each coordinator runs as its own session started in its project, not as a director subagent, because a Claude Code subagent cannot spawn further subagents and the project's AGENTS.md, setup record and guards must bind to the right checkout.
- Coordinator recommendation: deliver the read-only portfolio view before any delegation.
- From the home repo pattern, only the repo list and cross-repo session are taken; skills are already distributed by the plugin/package, so no shared-skill home repo.
- The project list comes from the I0069/J002 inventory; no second registry.
- confirmed by operator 2026-11-29: the limit of 2 concurrent workers applies machine-wide when the director delegates. J001 found the existing ledger is per clone and does not count headless sessions, so J003 adds the director's own count. Operator refinement 2026-11-29: the machine-wide session limit is configurable in setup, default 2.
- confirmed by operator 2026-11-29: J003 may launch one live headless coordinator per host (Claude Code and Pi, Windows) in a test project or disposable clone to observe that its hooks and guards apply.

## J001

- Status: completed
- Objective: Ground how a session can start, message and collect results from a coordinator session in another checkout, on Claude Code and Pi, Windows and Linux.
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- For each host and OS: supported mechanism to start a session with a given cwd, send it a task, and receive its result, with its version and limits.
- Whether project guards, setup record and AGENTS.md bind in that child session.
- Each claim cites code, official documentation or an observed local run; unverified facts are marked.
- A recommended delegation mechanism, or the explicit blocker when a host lacks one.

### Evidence

- [A001](jobs/J001/A001.md): researcher report. Claude and Pi: one headless process per checkout (process cwd, task on stdin or @packet, stream/JSONL result); no cross-process messaging; guards in a headless coordinator unobserved; remote sessions blocked. Corrections: Claude subagent depth defaults to 3; the parallel-worker ledger is per clone and does not count headless sessions.

## J002

- Status: completed
- Objective: A read-only director portfolio lists every inventoried project with its initiatives, the next eligible job, and what awaits the operator.
- Depends on: None
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The view reads each project through `isswf-status`, without dispatching, writing or remote calls.
- Missing or non-parsing projects are shown, not hidden or repaired.
- A director skill (`isswf-director`) and its glossary entries exist in both languages; docs mirrors updated.
- Focused tests on Windows and Linux paths.

### Evidence

None.
- PR #442: portfolio command, isswf-director skill, Director glossary, README section and director diagram; V003 pass; CI green on 3aa39505

## J003

- Status: completed
- Objective: The director hands an operator-granted task to the right project's coordinator session and reports its result, without granting authority of its own.
- Depends on: J001, J002
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The handed task states the operator's exact grant; the coordinator applies its own project's rules and guards.
- The director never edits, commits, pushes or merges in a project itself.
- Concurrency across projects respects the operator's limit.
- Verified on both hosts, or the unsupported host is an explicit blocker.

### Evidence

None.
- PR #443: isswf-director launch/status/list/config, machine-wide session limit (setup, default 2), Pi stream parsing; V005 pass; CI green on 84b8365c; operator approved the merge 2026-11-29 with Linux live runs unobserved (known limit).
- Live runs on Windows 2026-11-29 in a disposable test project: Claude Code and Pi children started in the project and the isSWF command guard refused `npm install` inside them; results returned through status.
- Live runs on Linux (WSL Debian) 2026-11-29 after the merge: the Claude Code child started in the project with isSWF loaded; the command guard refused `npm install left-pad` inside it; the result returned through status; run files were 700/600. The Pi child started in the project but its configured model was unavailable for the WSL account, and the director reported `failed` (`no-successful-terminal`); Pi on Linux stays unobserved past session start (environment blocker, not a director defect).
