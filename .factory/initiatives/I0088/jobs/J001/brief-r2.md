# Job brief J001 / r2

Revises [brief-r1.md](brief-r1.md) with the Windows observations of 2026-12-07; objective and acceptance stay in [plan.md](../../plan.md).

## Identity and authorization

- Source: operator chat 2026-12-06; initiative start 2026-12-07 ("adelante con la iniciativa I0088").
- Authorization: initiative start covers this job through review and integration into `initiative/I0088`. Risk LOW: tooling for an opt-in dogfood runner and its test; no guard, grant or authority code.
- Target base: b4171962 (main), initiative branch `initiative/I0088`.
- Memory and index: Engram project `isswf` available to the coordinator; Codegraph available to the coordinator. A Claude worker child may or may not expose them; report actual use.

## Observed on Windows 11 (coordinator, 2026-12-07, at b4171962)

- `node tests/isswf-dogfood.mjs .` fails at `tests/isswf-dogfood.mjs:99`: expected `host-pi failed`, actual `host-pi unavailable`. The test writes `pi.cmd`/`claude.cmd` shims on Windows (`tests/isswf-dogfood.mjs:88-91`).
- `node tools/isswf-dogfood.mjs --output <dir> --host-journeys pi,claude`: setup and status passed; `host-claude` passed (real `claude.exe`, 8.7 s); `host-pi` reported `unavailable`, `ENOENT: spawnSync pi ENOENT`, although `pi` is on PATH as `~/.pi/agent/bin/pi.cmd` (also `pi.ps1`, `pi-launcher.js`).
- Cause (inferred, to confirm with a discriminating check): `run()` in `tools/isswf-dogfood.mjs:64-81` calls `spawnSync(command, args)` without a shell; on Windows Node does not resolve `.cmd`/`.bat` from PATHEXT and refuses to spawn them without a shell. `hostAvailable` (`tools/isswf-dogfood.mjs:274`) and `hostJourney` both go through it. Claude passes because `claude` resolves to an `.exe`.

## Scope

- In: make the runner start a `.cmd`/`.bat` host shim on Windows (both `--version` and the journey) without shell-injection risk from the prompt or paths (the prompt has spaces and backticks-free text; paths may have spaces); keep Linux behavior; make `tests/isswf-dogfood.mjs` pass on Windows and Linux. Then run the real journeys `--host-journeys pi,claude` on Windows and record the result per host; a host that still fails is named with its evidence and an issue draft (the runner's `issueDrafts`).
- In: the plan decision from I0076 J005 V004 I2: observe whether Claude's `fs.stat` reports a junction as `isLink` (director pane, `tools/isswf-director-pane-core.mjs:81,167,227,261`). If the worker cannot observe it from inside the Claude plugin runtime, name the missing capability in the attempt record; do not change the pane without the observation.
- Out: other jobs (J002), Pi launcher changes (`tools/isswf-pi-launch.mjs`), host or global configuration, installing anything, `gh` issue creation (drafts only).

## Acceptance

See plan J001. Concretely: focused test passes on Windows; a real Windows run report shows `host-pi` and `host-claude` passed, or each failure named with an issue draft.

## Methodology considered

- isswf-tdd: selected. The failing Windows test is the RED; if the fix needs a new behavior (shim resolution), add a test-only RED commit before the GREEN.
- isswf-debug: selected lightly: confirm the cause with one discriminating check (e.g. `spawnSync('pi', ['--version'])` vs. with the resolved `.cmd`).
- isswf-e2e: selected: the host journeys are the E2E surface; report the real run.
- isswf-writing: not selected unless a guide changes; if `docs/en/development.md` dogfood text changes, update `docs/es/development.md`.
- isswf-security: not selected: no trust boundary; but shell use must not interpolate the prompt unquoted.
- design/execution/verification principles: not selected: local helper change.

## Checks

- `node tests/isswf-dogfood.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --tier job` (after `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund` in the worktree), real `node tools/isswf-dogfood.mjs --output <scratch> --host-journeys pi,claude`. Record wall-clock time of each.

## Implementation unit

One unit: runner fix + test + Windows run evidence; commit point after GREEN and after the real run record.
