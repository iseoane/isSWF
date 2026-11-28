# Job brief J003 / r2

Replaces the r1 placeholder. Scope narrowed by operator decision 2026-11-28 after J001 ([A001](../J001/A001.md)): isSWF owns no deletable version, so J003 is a read-only report, with no deletion.

## Identity and authorization

- Source: operator chat 2026-11-28 ("para claude la a me parece bien", then "Ok" to the Pi variant).
- Authorization: preparation only until J002 is integrated and the operator starts J003.

## Objective

A read-only command reports installed isSWF versions per host and what will happen to them, so the operator sees accumulation without isSWF deleting anything.

- Claude Code: each version under `~/.claude/plugins/cache/<marketplace>/isswf/`, marking the active one (from `installed_plugins.json`) and, for orphaned ones, the `.orphaned_at` date and the expected host sweep date (14 days later, documented host behavior, not guaranteed).
- Pi: the single managed checkout's version and commit; states that Pi keeps no previous copy and there is nothing to clean.
- Both: inventoried projects (J002) whose recorded version differs from the installed one; unknown usage reported as unknown.

## Design inputs to settle when J002 lands

Command name and placement (likely a `versions` command of the J002 tool), Linux cache paths verified by tests with injected paths, and wording in the operations guide. Details go in brief r3.
