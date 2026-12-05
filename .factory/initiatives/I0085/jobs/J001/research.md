# I0085 J001 research summary

Researcher: Claude isswf:isswf-researcher sonnet/high, checkpoint 4dc9ac25, base a358d6c1, read-only, no commands or model calls run. Pi facts come from the Pi 1.8.0 docs, not `pi --help`.

## Verdict

Conditional GO, researcher first. Only feasible as a direct headless `pi` process started by a new guarded Node launcher. pi-subagents has no CLI entry that launches a named agent.

## Findings

- Launch: `node <pi entry> --mode json --model nan/deepseek-v4-flash:<effort> --tools <per role> --append-system-prompt <role profile> --no-extensions -e <isSWF guard extensions> --no-mcp --offline`, with `shell:false` and `cwd` set to the checkout. Patterns: `tools/isswf-director.mjs` (`hostArgv`, `resolveHost`, `detachedSpawn`, `piOutcome`) and `tools/isswf-review-launch.mjs`.
- Guards: the Claude hooks bind only `Agent` calls by agentId and never see the Pi child. Load the Pi command and record guards with `-e` and run `guardDispatch({host:'pi'})` inside the launcher.
- Permissions: Claude approval rules do not apply to the child, and Pi has no sandbox. A worker's `bash` is constrained only by guard extensions that fail open.
- Output: `tools/pi-jsonl-projection.mjs` rejects tool-call blocks and is not reusable. Use a `piOutcome`-style reader. A JSON-mode exit code does not signal failure, so judge success from the events.
- Records: `Run:` has no form for a direct Pi session; add `pi session=<id>` or omit the line. The parallel-worker ledger does not count Pi launches.
- Host guide: `claude-code.md` (lines 16 and 70) needs an operator-authorized exception plus a new section; update `operations.md` and the Spanish mirrors.

## Unverified, needs live probes

- The `input` event fires for a CLI prompt. Without it the branch and record guards stay unbound with no signal.
- `-e` loading combined with `--no-extensions`.
- Process-tree kill and timeout on Linux and Windows.
- One end-to-end researcher run, then a worker run.
