# I0122: Review preparation runs the replay and says when checks did not run

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-21: Created from proposals P1 and P2 of the I0121 retrospective (`.factory/retrospectives/2026-12-21-i0121.md`), which the operator accepted ("Ok y ok"). Asked where to put them, with a small initiative before I0111 as the recommendation, the operator answered "Si iniciativa pequeña". It runs before I0111, after the operator restarts and updates Claude Code. The jobs run one at a time, because both change `tools/isswf-review-prepare.mjs` and its test.
- 2026-12-21: The operator started I0122, then I0111, then a retrospective of both: "coordinador 122 y luego la 111, y finalizamos con retro de ambas ¿ok? tienes todo aprobado para las 3 acciones." This starts every job of I0122 and I0111, their integration included.
- 2026-12-21: The operator asked "si la recomendacion es hacer un codegraph index, ¿no lo podemos automatizar en lugar de pedirselo al usaurio?". The coordinator proposed to run `codegraph index` at activation when `codegraph status --json` reports `index.reindexRecommended`, to change the rules that forbid it, and to add it here as J003 on a yes. The operator answered "si". Creating a missing index still needs the operator's yes.
- 2026-12-21: The operator asked whether the 5.6 models can be used now. Probe: the pinned adapter 0.117.1 with `CLAUDE_CODE_EXECUTABLE` set to the installed Claude Code 2.1.354 ran `claude-sonnet-5-6` with effort medium and `claude-opus-5-6` with effort low (`model_usage`); its bundled SDK 0.3.341 predates them. The dispatches of this initiative set that variable and keep the `sonnet` and `opus` aliases of the selection. The defaults do not change here: the proposal in the I0121 plan still waits for an adapter with Claude Agent SDK 0.3.354 or later.
- 2026-12-22: Gate-tamper flags of J001: `tooling/quality/stale-statements.json` and `tooling/quality/test-budgets.json` (quality) and `tools/isswf-review-checks-core.mjs` (check-tool). The coordinator applies the operator's start of 2026-12-21 ("tienes todo aprobado para las 3 acciones") as the approval, as the general approvals of I0117 and I0121 were applied, for the flagged paths that each brief of I0122 and I0111 lists. Reviews V001 and V002 read these diffs and passed. The operator was not asked again about these paths.
- Operator 2026-12-21: retrospective accepted. It runs jointly with the I0111 retrospective ("finalizamos con retro de ambas").

## J001

- Status: completed
- Size: S, install source of the replay
- Objective: The RED/GREEN replay of `isswf-review-prepare` uses the review worktree's locked install when its lockfile is the candidate's, so an initiative that changes a lock keeps its automatic replay
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- With a review worktree whose install matches the candidate's lock, and a project checkout whose lock differs, the replay runs its pairs instead of ending as `deps-lock-differs`. Today `runReplays` always receives `installSource: target.root`. Without such an install the refusal stays, no other install is linked, and its text names a checkout where `npm ci` helps. Tests cover both cases on Linux and Windows.

### Evidence

- Pending.
- Merged into initiative/I0122, reviews V001 and V002 passed, job-tier stamp on d3144155
- merge risk: low (V002)

## J002

- Status: completed
- Size: XS, preparation warning
- Objective: `isswf-review-prepare` warns the coordinator when the brief checks were skipped because the checkout was not at the candidate or not clean, also when no `--worktree` was given
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A preparation without `--worktree` whose brief checks were all skipped for the checkout prints a warning, in the result and on stderr, that names the reason and tells the coordinator to use `--worktree`. The existing test that expects no warning without `--worktree` changes with this behavior. A preparation whose checks ran prints no such warning. The guides describe it in both languages where they describe the current warning.

### Evidence

- Pending.
- V002 pass (low) at 7bf37043 after V001 fail corrected in A002; job tier passed in 275 s with stamp at f56b7a8d
- merge risk: low (V002)

## J003

- Status: completed
- Size: S, one automatic command at coordinator activation and the rules that forbid it today
- Objective: The coordinator rebuilds an outdated Codegraph index itself at activation instead of asking the operator to run `codegraph index`
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When `codegraph status --json` of the primary checkout reports `index.reindexRecommended: true` and no rebuild in progress, the coordinator's activation runs `codegraph index` there once and reports it in one line. It runs nothing when the index is current, absent or being rebuilt, or when Codegraph is not installed, and it never runs `codegraph init`. A failure or timeout is reported and does not block the work. The rules in `AGENTS.md`, the records reference and the setup skill allow exactly this case, and the guides describe it in both languages. Tests cover each outcome with a stand-in command on Linux and Windows.

### Evidence

- V001 pass at 0c92aada, V002 delta pass at ce85b778, V003 delta pass at 0ea42593f806bb31c5c3c2f3cc07c562d851db1c; job tier exit 0 at 6f798b0a (stamp); one live rebuild on Linux at 0c92aada
- Merged with the initiative as pull request #97 at a54be5894949bab3b8240007cc8ec2d354074e88; CI run 50937733961 green on ubuntu-latest and windows-latest; initiative tier 90 passed at that head
- merge risk: medium (V003)

## Proposals

- None.
