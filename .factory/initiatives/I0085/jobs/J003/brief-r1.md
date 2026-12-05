# Job brief J003 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("y aun nos faltaria el worker no??", "ok ¿no podemos arrancarlo ya??").
- Authorization: implement on branch `i0085-j003` in its worktree; commit there; no push, PR or merge. Live Pi calls to `nan/deepseek-v4-flash` only for the guard-load and two refusal probes plus at most one worker smoke run, each short with a timeout. No global or user settings changes; installing dev dependencies under `tooling/quality` with `npm ci --prefix tooling/quality --ignore-scripts` is allowed. Risk MEDIUM-HIGH (adds a shell-bearing child outside Claude approvals).
- Target base: 71b0c23f5d61185f56e8870630e2d7f6e03caa84 (J002 head, not yet merged).

## Objective

See the J003 entry and acceptance in [plan.md](../../plan.md). Inputs: [J001 research](../J001/research.md), J002 records (V001-V004 findings F2, F7, F8), `tools/isswf-pi-launch.mjs`.

## Scope

- In: `tools/isswf-pi-launch.mjs` and its test, the Pi guard extensions only if needed to load or to report a load failure, `.agents/hosts/claude-code.md`, `docs/en/operations.md`, `docs/es/operations.md`, verification wiring the guards require.
- Out: `hooks/register.tsx`; Pi-coordinator dispatch; other roles; I0080 files.

## Notes

- Start with why `tools/git-evidence-pi-extension.mjs` did not register (import of `@earendil-works/pi-ai` without `node_modules`), then check the record and command guard extensions the same way.
- The stop rule is hard: if a refusal probe does not refuse, do not add the worker role; record the result and return.
- The worker child gets `checkout:` and `branch:` lines; keep the parallel-worker ledger gap and the absence of Claude approvals as stated limits.

## Methodology considered

- isswf-security (trust boundary; shell-bearing child) and isswf-writing for the docs: open both SKILL.md files. Design principles for the launcher contract.

## Checks

- `node tests/isswf-pi-launch.mjs .`, the guard extension tests touched, `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock times.
