# Job brief J005 / r1

## Identity and authorization

- Source: https://github.com/iseoane/isSWF/issues/463 (needs-triage; triaged ready by the coordinator 2026-12-01).
- Trusted reference: operator decision 2026-12-01: "J005 en I0074 y atacarlo".
- Project: /home/iseoane/Work/isSWF
- Authorizes: edits and commits in a job worktree; the coordinator pushes, dispatches the Windows measurement, opens the PR. Recovery/identity code: the operator approves the merge.

## Objective

windowsProcessIdentity (tools/isswf.mjs ~133) survives a loaded machine and reports why it failed.

## Scope

- Raise the spawnSync timeout from 15 s to 60 s, with a comment stating why.
- Replace the single "Windows process identity unavailable; recovery remains blocked" with a message that keeps that prefix and adds the cause: timeout (result.error.code ETIMEDOUT or signal), spawn error code, exit status with stderr trimmed to a short bound, or unparsable output (JSON.parse inside the same handling).
- Keep the PID, creation time and boot time binding, the validation and ceased()'s fail-closed catch unchanged.
- Test: cover the cause formatting by factoring it into a small pure function testable on Linux, if that keeps the code simple; otherwise state why not.

## Exclusions

- Replacing PowerShell/CIM; other timeouts; test overlaps.

## Acceptance

See plan.md J005 Acceptance.

## Pending decisions

- None.

## Inputs and bases

- Target codebase base: given in the dispatch prompt.

## Next step

Background worker in /home/iseoane/Work/isSWF-worktrees/i0074-j005 on branch fix/i0074-j005-windows-identity.

A next step is a proposal, not an execution grant.
