# Retrospective

## Review identity

- Trigger: explicit work-session close (operator request 2026-11-30, "desde el viernes incluido a ahora")
- Job or session label: session close 2026-11-27 to 2026-11-30
- Reviewed interval, from the previous retrospective when applicable: from the end of `2026-11-22-session-close.md` (main e799c27f, 2026-11-22 20:50) to 484f821b on 2026-11-30.
- Grant and authorized project: isSWF repository, operator standing grant (records to main, merges unless HIGH risk)
- Retrospective status: complete
- If pending, reason: not applicable

## Evidence reviewed

| Source | Revision or time | What it supports |
| --- | --- | --- |
| `git log --first-parent main` since 2026-11-27 | 484f821b | Delivered units, releases v1.9.12 to v1.11.1 |
| Plans and job records of I0066 (J009-J011, J014, J015, J017-J019), I0067, I0068, I0047, I0069, I0070, I0071 | 484f821b | Rounds, failed reviews, misses |
| `.factory/initiatives/I0067/jobs/J002/V003.md` Misses block | 484f821b | The only recorded miss in the interval |
| `.factory/verification.json` | 484f821b | Which tests have their own job-tier row |
| Failed CI runs of PRs #427, #434, #435, #447, #448, #450 (`gh run view --log-failed`) | 2026-11-27 to 2026-11-30 | CI failures after local checks |
| Plans and job records of I0066 J001, J003-J008, J012, J013, J016; failed CI runs of PRs #405 and #407 | 2026-11-23 to 2026-11-26 | Rounds, failures after review |
| `.factory/initiatives/I0058/plan.md` deferred candidates | 484f821b | Duplicate check |

## Work and outcomes

- 2026-11-23 to 2026-11-26: guards skipped outside isSWF repositories (v1.9.10); I0066 J001, J003-J008, J013, J016 (Run line required at complete, one-command integrate, faster Windows verification, ci-only miss blocks, one-command review dispatch); v1.9.11.
- I0066 closed (J009-J011, J014, J015, J017-J019); v1.9.12, v1.9.13.
- I0068 closed (records-only push record check); I0067 closed (recovery: migration journal, exec lease, reboot owner checks); v1.9.14, v1.9.15.
- I0047 closed (Pi initiatives widget, loopback panel retired); v1.9.16.
- I0069 closed (project inventory, version report); v1.10.0.
- I0070 closed (director portfolio and launch); v1.11.0.
- I0071 closed (full check about 1415 s to about 620 s on Windows; spawn budgets and timeout margins); v1.11.1.
- Pending or active jobs: none. Every plan in `.factory/initiatives/` has only `completed` jobs at 484f821b; no open PRs, no worktrees, only `main` on the remote (checked 2026-11-30).

## Findings

| Finding | Evidence | Impact | Fact, inference, or unknown |
| --- | --- | --- | --- |
| Most jobs needed one correction round: 14 of about 25 jobs in the interval have one failing review before a pass. | V records of I0066-I0071 | One extra reviewer run per job; no job exceeded two rounds except I0070 J003 (5 attempts) | Fact |
| `isswf-handoff coverage` makes CI fail on a candidate until its covering review record is committed; it recurred three times. | PRs #405, #434 and #450 failed runs; I0058 deferred candidate "must run at the head that holds that record" | One red CI run and one wasted full local run (J006 A/B runs exited 1 for this only) | Fact |
| The `ci-only` miss of I0067 J002 named `tests/release-package.mjs` as the missing check; it still has no job-tier row and runs only in the initiative-tier `check-quality`. | V003 Misses block; `.factory/verification.json` | A job touching state migration or packaging can again pass its job tier and fail CI | Fact; the procedure requires a verification refresh, and it was not done |
| Dead-code analysis (Knip) runs only in CI (`dead-code` row has cost `ci`), so a new tool file missing from `tooling/quality/knip.json` failed CI after review. | PR #407 failed run 45879829177 in Dead code; I0066 J013 V001 S1 caught the same class in review | One red CI run and one blocking finding for a config line | Fact; whether #407 had a passing review at that head is not re-checked (inference) |
| I0066 J001 changed its acceptance mid-job: the Run-line refusal moved from `create` to `complete` by operator decision, after 3 attempts. | I0066 plan J001 | Extra attempts; the decision was a design gap, not a defect | Fact |
| New mechanical checks failed CI on their first push because they were measured on one platform. | PR #448: budgets measured on Windows failed on Linux (`bun-release` 619 against 1) | One correction; fixed with per-platform budgets | Fact |
| A fixed sleep in a test failed under the new parallel runner. | PR #447: `token-native-auto-pi.mjs` interleave assertion | Fixed by waiting on the settled state | Fact |
| Splitting `release-package` cost 176 s because each part repeated the build; reverted. | I0071 J005 commits 467a51ab, 16aa7b18 | One wasted attempt | Fact |
| The full gate is throughput-bound: remaining time is git spawns plus `release-package` (about 460-480 s alone). | I0071 J006 evidence | Further gains need cheaper git use or a cheaper release-package, not more splitting | Inference |
| I0070 J003 sizing miss: 5 attempts and 5 reviews. | `.factory/initiatives/I0070/jobs/J003/` | Recorded size did not anticipate the operator decisions taken during the job | Inference; the size and reason were not re-read for this report |

## Misses

- Kind: ci-only
- Observer and evidence: coordinator, CI on PR #427 at 883606764fbd76781b7ccf6c65b296e328c1514e failed in Portable checks (`tests/release-package.mjs` recover-state on a done journal) and in plan parsing
- Candidate SHA that passed and passing review (verdict quoted): f1d504c33909118fa197f72cbcbd31155d804c46, V002 "pass"
- Local checks on that candidate: phase, interruption and publication tests, check-docs, job tier; `tests/release-package.mjs` not run
- Missed defect (path:line, class, origin): `tools/state-migration.mjs:176` refused a live claim over a done journal; introduced; fixed in efc648c931b4a2c1a1e285569afdaa087ab1707f
- Why not caught: `tests/release-package.mjs` has no row in `.factory/verification.json`
- Attribution: check `node tests/release-package.mjs .`
- Fix and regression, with status: code fixed; verification refresh still open (see proposal P1)

## Improvement proposals

| Proposal and destination | Evidence and impact | Existing source or duplicate check | Structural fix considered first | Verification | Scope: current grant or new grant required |
| --- | --- | --- | --- | --- | --- |
| P1: add a `release-package` row to `.factory/verification.json` with cost `job`, selected by paths (`tools/state-migration.mjs`, `tools/build-release.mjs`, `tools/release-source.mjs`, package allowlists) | I0067 J002 miss; the procedure requires the refresh | Not in verification.json; no existing proposal | Yes: it is a check row | A job touching those paths runs it in its job tier | Current grant (records and checks); job size S |
| P2: let `isswf-handoff coverage` accept a candidate whose covering review is the uncommitted latest V record, or run coverage in CI only after records land | Second occurrence (#434, #450) of the I0058 deferred candidate | I0058 deferred list, "From I0057 J002" line; promote it to a job | Yes: tool behaviour | J006-style A/B run exits 0 before the V record commit | New job; MEDIUM (review coverage is a guard), needs operator choice of option |
| P4: give the `dead-code` row cost `job`, selected when a diff adds a file under `tools/` or `tooling/`, or make Knip fast enough locally | PR #407 and J013 V001 S1 | Row exists with cost `ci` | Yes: tier change | A job adding a tool file reports a Knip failure locally | Current grant; job size S; check Knip local time first |
| P3: a budget or platform-dependent check is measured on Linux and Windows before its first push | PR #448 | No existing rule | Partly: CI already catches it; a prose reminder in the worker brief is enough | Next measured check passes CI on first push | Not proposed as policy; one event |

- Actual tracker issue created or updated: no.
- Policy, `AGENTS.md`, or skill edited: no.

## Session-close safety

- Active work left untouched: none active.
- Pinned briefs and inputs left unchanged: yes.
- Last known states and evidence; unknown states remain unknown: all jobs `completed` at 484f821b.

## Limits and next action

- Missing or inaccessible evidence: 2026-11-23 to 2026-11-26 have no retrospective; job sizes were not compared one by one.
- Analysis failure, if any: none.
- Delivery impact: retrospective pending does not block an otherwise verified delivery.
- Proposed next action and whether it needs a new grant: P1 and P4 as one small job under the current grant; P2 needs an operator decision on the option.
