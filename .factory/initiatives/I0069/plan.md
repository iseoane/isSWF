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

- Status: completed
- Objective: Setup records each set-up project in a per-user local inventory, and a read-only command lists the projects with their state directory, pinned or observed version and whether the path still exists.
- Depends on: J001
- Size: M (new tool, setup-skill hook, packaging and bilingual docs; focused tests).
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-setup` adds or updates the current project's entry; no entry is written for a non-isSWF repository.
- The list command is read-only, shows missing paths as stale without deleting them, and marks the inventory incomplete for projects set up before it existed.
- The inventory lives in a per-user location outside any repository, holds no secrets, and works on Windows and Linux for Pi and Claude Code.
- Focused tests cover add, update, stale path and empty inventory.

### Evidence

None.
- PR #438 merged at bd6c53ca; CI green (portable, ubuntu, windows); review V002 pass after V001 fail corrected in A002

## J003

- Status: completed
- Objective: A read-only command reports installed isSWF versions per host (Claude cache versions with active and orphaned state and expected host sweep date; Pi's single checkout) and inventoried projects whose recorded version differs, without deleting anything.
- Depends on: J001, J002
- Size: S (read-only report over known paths and the J002 inventory).
- Brief: [brief-r3.md](jobs/J003/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The report lists each Claude cache version with active or orphaned state, the `.orphaned_at` date and the expected sweep date, and Pi's installed version and commit with the note that Pi keeps no previous copy.
- Inventoried projects whose recorded version differs from the installed one are listed; unknown usage is reported as unknown.
- The command never deletes, moves or edits anything; missing host locations are reported, not created.
- Focused tests cover active, orphaned, missing-location and unknown-usage cases with injected Windows and Linux paths.

### Evidence

- PR #439 merged at a57180a5 (head 76b46aec); CI green on the PR head and on main (run 46194876537); review V002 pass after V001 fail corrected in A002; live Windows `versions` run matched the observed cache. Known limit V002 N1 (unscoped npm source with version is dropped).
