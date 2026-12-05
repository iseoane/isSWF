# Job brief J001 / r1

## Identity and authorization

- Source: operator chat 2026-12-05 ("quiero que el researcher sea un subagente en pi con deepseek-v4-flash high, y el worker sea un subagente en pi con deepseek-v4-flash medium"; "arranca la I0085").
- Authorization: research only; read-only. No model calls to Pi, no installs, no config or code changes. Risk LOW.
- Target base: a358d6c19b8cb8302826c30039b18b239e93dc99.

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `.agents/hosts/claude-code.md` (reverse Pi reviewer route, dispatch guard, branch guard, report retrieval), `.agents/hosts/pi.md`, `hooks/register.tsx` dispatch and branch guards, `tools/pi-jsonl-projection.mjs`, `docs/en/operations.md` dispatch selection, the installed Pi CLI and pi-subagents behavior as documented locally (`pi --help`, package READMEs; no model calls).
- Out: implementation; changing host contracts; I0080 work.

## Questions

1. Can a Claude coordinator launch `pi` (print/JSON mode, or the subagent tool) for a worker and a researcher with their isSWF role, model `nan/deepseek-v4-flash` and thinking level, from Bash on Linux and Windows Git Bash?
2. How is the child bound to its checkout/branch, and what does the branch guard cover?
3. Permissions: what tools does the Pi child get, and how do Claude approval rules apply (or not) to it?
4. How are the report and attempt record retrieved, and how are cancellation, timeouts and recovery handled?
5. What must change in the claude-code host guide, dispatch guard and `dispatch-selection.json`?
6. Go/no-go and the smallest viable design, with open risks.

## Methodology considered

- isswf-researcher role; design principles for the proposed contract change.

## Checks

- None (no code change). Report cites file:line for each claim; unverified behavior is labeled unverified.
