# I0069: Inventory of set-up projects and safe cleanup of obsolete isSWF versions

Type: enhancement

## Objective and authority

The operator can list which repositories on the machine have an isSWF setup and which version each one uses, and obsolete installed isSWF versions that no listed project uses can be removed safely with confirmation. Operator request 2026-11-28 ("prepara una iniciativa para acometerlo!") after reviewing the scope deferred by I0038/J003. Preparation only: no job starts without an explicit operator start.

## Decisions

- confirmed by operator (I0038/J003): never update or delete silently; show the list and confirm before any deletion; keep the immediately previous version.
- I0038 grounding (J001, J003 planner A001) stands as input: Pi updates in place; Claude Code owns its plugin cache; no supported keep-previous guarantee; shared legacy store needs cross-project serialization. J001 re-checks it against current hosts.
- New observation (coordinator, 2026-11-28, Windows, Claude Code): `~/.claude/plugins/cache/isswf/isswf/` holds 1.9.3, 1.9.4, 1.9.5, 1.9.9 and 1.9.10 while 1.9.16 is released, so old Claude plugin versions do accumulate on this machine. `~/.local/share/isswf` is absent here.
- assumption: projects set up before the inventory exists are unknown; cleanup treats unknown usage as in use or asks.
- No daemon, background service or custom package manager.

## J001

- Status: completed
- Objective: Re-ground where isSWF versions accumulate per host and OS today, whether the host manager prunes them, and what a deletion may safely touch.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- For Claude Code and Pi on Windows and Linux: where old versions live, whether the host prunes them and when, and whether a running session can be using a given cached version.
- Each claim cites code, official host documentation or an observed local listing; unverified facts are marked.
- A recommendation of what isSWF may delete itself, what it must delegate to the host manager, and what stays unsupported.

### Evidence

- [A001](jobs/J001/A001.md): researcher report with coordinator correction. Claude cache: old versions carry `.orphaned_at` and await the host's 14-day sweep (oldest 12 days on 2026-11-28); Pi resets in place; legacy store absent and has no store-wide serialization. isSWF owns no deletable version today.

## J002

- Status: pending
- Objective: Setup records each set-up project in a per-user local inventory, and a read-only command lists the projects with their state directory, pinned or observed version and whether the path still exists.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: Awaiting J001 and an explicit operator start.
- Next step: Refine the brief with J001 findings.

### Acceptance

- `isswf-setup` adds or updates the current project's entry; no entry is written for a non-isSWF repository.
- The list command is read-only, shows missing paths as stale without deleting them, and marks the inventory incomplete for projects set up before it existed.
- The inventory lives in a per-user location outside any repository, holds no secrets, and works on Windows and Linux for Pi and Claude Code.
- Focused tests cover add, update, stale path and empty inventory.

### Evidence

None.

## J003

- Status: pending
- Objective: A confirmed cleanup lists the obsolete isSWF versions no inventoried project uses and removes only those whose deletion J001 proved safe, keeping the immediately previous version.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: Awaiting J002, an explicit operator start, and an operator decision: J001 found isSWF owns no deletable version (Claude's host sweeps orphaned versions after 14 days; Pi keeps no copy; legacy store deletion unsupported), so keeping the previous version and deleting it both conflict with host ownership.
- Next step: Operator chooses (a) narrow J003 to a read-only report of orphaned/unused versions and their sweep date, or (b) drop J003.

### Acceptance

- Cleanup shows the candidates, the kept versions and why before confirmation; without confirmation nothing changes.
- The running version, the immediately previous one and any version used by an inventoried project or of unknown usage are never removed.
- Unsupported host locations are reported, not deleted.
- Focused tests cover refusal, confirmation, in-use and unknown-usage cases on Windows and Linux paths.

### Evidence

None.
