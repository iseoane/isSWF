# Job brief J001 / r2

## Identity and authorization

- Source: operator chat 2026-11-28 creating the director initiative.
- Authorization: operator start 2026-11-29 ("vamos a por el I0070"): one read-only researcher call, no retry.
- Profile: researcher (read-only). Target base: 3d377de8d58153ba3c1d9b27bf9197b4dfaa56a6 (r2 rebases r1 onto main after I0069).

## Objective

Find the supported way for one session to start, task and collect a coordinator session in another checkout, per host and OS.

## Questions

1. Claude Code: headless `claude -p` with a cwd, local session messaging (ListAgents/SendMessage), remote/cloud sessions; does the child load the project AGENTS.md, CLAUDE.md, plugin hooks and guards; can it delegate to its own subagents.
2. Pi: equivalent session start with a cwd and result collection.
3. Windows and Linux differences.
4. Cost and concurrency control across sessions.

## Inputs

- https://www.aihero.dev/the-home-repo-pattern (analysis in the operator chat); `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`; `docs/en/operations.md` (dispatch and command guards).

## Quality inventory

Lint, tests, dead code and docs checks exist through `node tools/check-quality.mjs` and CI; no build step; no clone detector. Not affected by a read-only job.

## Methodology considered

- researcher: selected. verification-principles: selected (cite evidence, mark unverified).
- security: selected to flag authority leakage between projects.
- design-principles: deferred to J003. TDD, e2e: not selected.

## Exclusions

No file changes outside the attempt record; no install, update, wrapper invocations or provider calls beyond the researcher itself; no session launched in another project without a separate grant.

## Return

Per question: answer, evidence, confidence, OS status; then the recommended mechanism or blocker.
