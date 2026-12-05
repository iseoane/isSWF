# Job brief J002 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("ok! adelante!") after the J001 research.
- Authorization: implement on branch `i0085-j002` in its worktree; commit there. No push, PR or merge (coordinator owns delivery). Live Pi calls to `nan/deepseek-v4-flash` are authorized only for the four probes in the J002 acceptance; keep each probe short with a timeout. No installs, no global or user settings changes. Risk MEDIUM.
- Target base: 51ac318f24ec0cf1e3ec26a8ee5513fcd3f6ee99.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md). Research input: [J001 research](../J001/research.md).

## Scope

- In: new `tools/isswf-pi-launch.mjs` (researcher role only), its test, `package.json` test wiring if the project uses it, `.agents/hosts/claude-code.md`, `docs/en/operations.md`, `docs/es/operations.md`, `docs/durable-work.md` (`Run:` form `pi session=<id>`), glossaries only if a new term is introduced.
- Out: a worker route; changes to `hooks/register.tsx` or `pi-jsonl-projection.mjs`; I0080 files.

## Notes

- Run `pi --help` first; the J001 flag facts came from docs only.
- Reuse `guardDispatch` from `tools/isswf-dispatch-guard-core.mjs` and the patterns in `tools/isswf-director.mjs` (`resolveHost`, `hostArgv`, `piOutcome`) and `tools/isswf-review-launch.mjs`.
- If the `input`-event probe fails, record it and stop before claiming guard binding; it decides whether a worker route can follow.

## Methodology considered

- isswf-writing for the host guide and operations docs; design principles for the launcher contract; isswf-security for the trust boundary (child outside Claude approvals).

## Checks

- `node tests/isswf-pi-launch.mjs .`, the related director and dispatch-guard tests, `node tooling/quality/check-docs.mjs`, `git diff --check`. Record wall-clock times.
