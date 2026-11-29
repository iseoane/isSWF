# Job brief J003 / r2

Supersedes the [r1](brief-r1.md) placeholder with the J001 mechanism ([A001](../J001/A001.md)) and the operator decisions of 2026-11-29 in [plan.md](../../plan.md).

## Identity and authorization

- Source: operator chat 2026-11-29 ("vamos a por el I0070"; machine-wide limit of 2; live test on Claude and Pi in a test project).
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk HIGH (the tool starts autonomous sessions in other checkouts), so the merge needs the operator's explicit approval.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. The worker launches no live session; the coordinator runs the live observations after review.
- Target base: the checkpoint commit named in the dispatch prompt.

## Objective

The director hands one operator-granted task to the coordinator of a named project by starting one headless session in that project's checkout, keeps at most two such sessions running on the machine, and reports each session's state and final result. It never edits, commits, pushes or merges in that project itself.

## Design (decided by the coordinator)

- New tool `tools/isswf-director.mjs`, JSON output like `isswf-projects`, with three commands:
  - `launch --project <abs> --host claude|pi --task-file <abs> --grant-file <abs> [--max-turns <n>] [--max-budget-usd <n>] [--dry-run]`.
    - The project must be an inventoried, existing entry (`listProjects`), else `project-not-inventoried`; its path is the child's process cwd. No other directory is passed (`--add-dir`, `--settings` are never used).
    - The child prompt is built from a fixed template: the coordinator invocation for the host (`/isswf:isswf-coordinator` or `/skill:isswf-coordinator`), then `Operator grant (verbatim, from the director's session):` and the grant file text, then `Task:` and the task file text, then a fixed line saying the director grants nothing and the project's own rules and guards apply. Task and grant are each at most 16 KiB and non-empty.
    - Claude argv: the resolved `claude` executable (on Windows the real `claude.exe`, never a `.cmd` shim, as `.agents/hosts/claude-code-review-launch.md` does), `-p`, `--output-format stream-json`, `--verbose`, plus the optional ceilings. Never `--bare`, `--dangerously-skip-permissions` or any permission-bypass mode. Prompt on stdin.
    - Pi argv: `pi` in JSON print mode with the prompt as `@<file>` and stdin closed, as `.agents/hosts/claude-code.md` "Reverse supplied-evidence contract" describes; no fallback host.
    - `--dry-run` prints the argv, cwd and prompt and launches nothing; tests use it and an injected spawner.
    - The run is detached; its stream goes to `<director-state>/runs/<runId>/stream.jsonl` with `run.json` (project, host, argv without secrets, pid, startedAt, grant and task SHA-256). `<director-state>` is the inventory's directory plus `director/` (`ISSWF_DIRECTOR_STATE` overrides it for tests).
  - `status [--run <id>]`: for each run, `running` (pid alive and no terminal event), `finished` with the final result text (Claude: the stream's `result` event; Pi: the projection's final assistant message via `tools/pi-jsonl-projection.mjs` rules), `failed` (nonzero exit, error event, malformed or missing terminal) or `unknown`. Read-only.
  - `list`: runs with project, host, state and times.
- Machine-wide limit: `launch` counts runs in state `running` and refuses with `capacity-reached` when two are running. The count is taken and the run recorded under an exclusive lock file in `<director-state>`; a stale lock (dead pid) is reported, not silently broken. The limit is 2 by default; `ISSWF_DIRECTOR_MAX` may lower it, never raise it above 2 without a code change.
- Skill `isswf-director`: extend the shared skill with a "Hand a task to a project's coordinator" section: only after the operator states the task and the grant in this session; write both to files, run `launch`, then report with `status`; never carry one project's grant to another; never act in the project directly; a refusal or `failed` state is reported, not retried automatically. Update README "Coordinator or director", the diagram's dashed arrow (now available, solid) in `docs/en|es/director.svg`, `docs/en|es/operations.md` and the glossary entry, in both languages.
- Known limits to document: a headless Claude child cannot ask for permissions, so a tool not allowed by that project's settings is refused inside the child; results move only by files (no cross-session messaging); remote/cloud sessions are not supported; the live observations below are the only evidence of guard binding.

## Acceptance

From the J003 plan entry:
- The handed task states the operator's exact grant; the coordinator applies its own project's rules and guards.
- The director never edits, commits, pushes or merges in a project itself.
- Concurrency across projects respects the operator's limit (2 machine-wide).
- Verified on both hosts, or the unsupported host is an explicit blocker: after review, the coordinator launches one live run per host on Windows in a disposable test project (a fresh Git repository with an isSWF setup, recorded in the inventory through `ISSWF_INVENTORY` pointing at a test inventory) with a harmless task, and records whether the plugin hooks/guards loaded (for example a refused out-of-scope command) and whether the result came back.

## Reading map (base `main`)

- `tools/isswf-projects.mjs` (`inventoryPath`, `listProjects`, CLI style), `tools/pi-jsonl-projection.mjs`, `.agents/hosts/claude-code-review-launch.md` (Windows executable resolution, argv form), `.agents/hosts/claude-code.md` (headless and Pi routes), `.agents/skills/isswf-director/SKILL.md`, J001 [A001](../J001/A001.md).

## Checks

- New `tests/isswf-director.mjs`: dry-run argv per host and OS (no `--bare` or bypass), prompt template, refusals (`project-not-inventoried`, empty or oversized task/grant, `capacity-reached`), lock behavior, status parsing of fixture Claude and Pi streams (finished, failed, truncated, unknown), with an injected spawner; no real host launched.
- ESLint on changed files, `node tooling/quality/check-docs.mjs`, `git diff --check`; adding a tool and changing the skill touches packaging, so `node tools/check-quality.mjs` once on the final candidate. Register the tool wherever packaging lists tools. Record each check's SHA and wall-clock time.

## Methodology considered

- design-principles, isswf-writing: selected. isswf-security: selected (authority boundary between projects, argv/prompt injection, lock). TDD: not selected.

## Exclusions

No cross-session messaging, remote/cloud sessions, automatic retries, permission bypass, or changes to the per-clone parallel-worker guard. No live launch by the worker.
