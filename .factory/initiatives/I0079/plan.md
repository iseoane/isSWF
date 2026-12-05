# I0079: Use Engram and Codegraph when they are installed

Type: enhancement

## Objective and authority

When Engram or Codegraph is installed, factory agents use them, and the factory can show whether they did. Today the factory only detects them (pane indicator) and asks in prose; the operator found that projmgm (Windows) recorded 51 observations, 3 sessions and 0 prompts with nothing since 2026-11-09 despite heavy use, and this coordinator skipped its own Engram rule on 2026-12-03. Operator request 2026-12-03 ("es la factoría quien tiene que forzar que los hooks de engram se usen si está instalado"; "de nada sirve saber que tenemos engram o codegraph si no hacemos uso de ellos"; "propónmelo en una iniciativa directamente"). Plan only; dispatch needs the operator's start.

## Decisions

- confirmed by operator 2026-12-03: "Acabemos las iniciativas arrancadas" — the coordinator runs the remaining jobs in dependency order without asking per job; stops only for product decisions, blockers, person-approval paths and merges.
- Source review 2026-12-03 (Engram docs PLUGINS.md and AGENT-SETUP.md; gentle-ai docs agents.md and engram.md): Engram enforces mechanically only session binding (Claude/Codex PreToolUse) and lifecycle capture (SessionStart, UserPromptSubmit, SubagentStop, SessionEnd); using memory is prose in its Memory Protocol. gentle-ai installs no Engram hooks and passes subagents task context, not memory. Claude Code hooks on Windows need Git Bash, `jq` and `curl`, and under Git Bash skip prompt persistence: a likely cause of projmgm's 0 prompts, unverified.
- isSWF cannot force a model to call a tool; it can verify the installation, pass identity and tools to every child, require a usage line in records and detect non-use mechanically. Detection reports first (observe), like the other guards.
- Order: J001 and J002 are independent; J003 after J002; J004 after J003.

## J001

- Status: completed
- Objective: A diagnosis on the Windows machine explains why projmgm stopped recording Engram sessions and prompts, with the fix applied or named.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Operator decides whether to set ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE=0.

### Acceptance

- Report shows `engram doctor`, the loaded Engram plugin or package and its hooks for the host used, `jq`/`curl`/Git Bash availability, and the project name Engram resolves in projmgm.
- The cause is evidenced or stays explicitly unknown; no workaround is claimed without a new session recorded under `projmgm`.

### Evidence

- 2026-12-05 A001: sessions recorded (32 for projmgm through 2026-12-02); prompts lost on Windows because the plugin's Git Bash safe mode exits before persisting; ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE=0 stored a probe prompt under projmgm. Fix named, not applied (user-global).

## J002

- Status: completed
- Objective: Setup verifies that installed Engram and Codegraph are actually working for the selected host and pins the project's Engram identity.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None; merged in PR #476 after CI passed on 29ac1656, operator approval 2026-12-03 ("Ook").

### Acceptance

- `isswf-setup` reports, per host, Engram lifecycle hooks present or missing (Claude plugin hooks, Pi `gentle-engram`), Windows prerequisites, and the Codegraph index state, without installing anything.
- The setup record stores the Engram project identity; setup offers to write `.engram/config.json` `project_name` when missing.
- Bilingual guides updated; tests cover Linux and Windows paths.

### Evidence

- A001-A003 and V001-V003 on branch i0079-j002-setup-engram-check; reviewed candidate 7f323860e718b6338ea05aaf1528e0dc15533cbe; job tier and focused test ok (coordinator); PR #476.

## J003

- Status: completed
- Objective: Every child brief carries the Engram identity and tool availability, and each attempt, research and review record states what memory and index use happened.
- Depends on: J002
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Briefs name the Engram project and whether Engram and Codegraph are available; worker, researcher and planner profiles require a "Memory and index" line (consulted, saved, unavailable, or not useful with a reason).
- `isswf-record-check` reports a missing line when the brief said the tools were available.

### Evidence

- PR #478 opened after V002 pass at candidate 4889e804 (V001 fail fixed in A002).
- V003 pass at 3b11057c; CI green at 4408dcd3; merged as PR #478 on operator authorization 2026-12-04.

## J004

- Status: completed
- Objective: A hook detects a coordinator or child session that had Engram or Codegraph available and never called them, and reports it.
- Depends on: J003
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: Worker running on brief-r2.

### Acceptance

- At turn end (coordinator) and subagent stop (children), the hook compares available tools with the calls in the transcript and reports non-use in the status line or record check; observe mode by default, enforce optional.
- Works for Claude Code and Pi on Linux and Windows, or names the host limit explicitly.

### Evidence

- Merged PR #480 (80a43a12) after V004 pass and green CI on 854e187a; V003-F1 and V004-I1 recorded as known-limit/not-material.
