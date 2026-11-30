# I0072: Retrospective follow-ups for local checks and review coverage

Type: enhancement

## Objective and authority

Act on the proposals P1, P2 and P4 of [the 2026-11-30 retrospective](../../retrospectives/2026-11-30-session-close.md). Operator decision 2026-11-30: "P1 y P4 juntos, p2 ci solo cuando esté todo subido".

## Decisions

- confirmed by operator 2026-11-30: P1 and P4 form one job; P2 makes CI enforce review coverage only once everything is pushed.
- Coordinator decision: J001, J003 and J002 run in that order, because all touch `.factory/verification.json`.
- confirmed by operator 2026-11-30 (option 2): `isswf-verify --tier job` runs every job-cost check, so a `release-package` row would add about 258 s to every job; J003 makes job-tier selection follow `covers` and the diff, and adds the row. J001 keeps only the Knip change.
- Coordinator decision: for P2, "everything pushed" means the pull request is ready for review (not a draft). A draft PR reports coverage without failing; a ready PR and pushes to `main` enforce it. Local `check-quality` reports it as a warning, since the push-time guard and integrate already enforce it.

## J001

- Status: completed
- Size: S (two verification rows, no tool behavior)
- Objective: a job's local verification runs Knip on Windows and Linux.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The `dead-code` row has cost `job` and runs on Windows and Linux if Knip passes on both; otherwise the reason is recorded.

### Evidence

- PR #452 merged (6cd29df8); CI green on Linux and Windows. Review [V001](jobs/J001/V001.md) pass; attempts [A001](jobs/J001/A001.md) (with the release-package row, 258 s on Windows), [A002](jobs/J001/A002.md) (Knip only, 3 s).

## J002

- Status: completed
- Size: M (CI workflow and check-quality behavior)
- Objective: review coverage fails CI only on a ready-for-review pull request or on `main`; on a draft pull request and in local `check-quality` it is reported as a warning.
- Depends on: J003
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A draft PR whose latest review record is not yet committed passes CI and shows the coverage warning; marking it ready re-runs CI and fails until the record is pushed.
- Pushes to `main` still fail on unreviewed commits. The push-time guard and `isswf-integrate` are unchanged.
- Docs (EN/ES) state where coverage is enforced.

### Evidence

- PR #454 merged (a89a3e83). Review [V001](jobs/J002/V001.md) pass (3 suggestions). CI observed: draft synchronize run had ISSWF_COVERAGE empty (warning), ready_for_review run 46371233129 had enforce and passed.

## J003

- Status: completed
- Size: M (selection logic in isswf-verify and its tests)
- Objective: `isswf-verify --tier job` runs a job-cost check only when the diff against the base touches one of its `covers` paths, and a `release-package` row runs for packaging and state-migration changes.
- Depends on: J001
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A diff touching `tools/state-migration.mjs` selects `release-package`; a docs-only diff does not. A check without `covers` keeps running on every job tier.
- The result JSON names skipped checks and why; `--only` and the initiative tier are unchanged.
- Docs EN/ES describe the selection.

### Evidence

- PR #453 merged (057fda4b); CI green on Linux and Windows. Reviews [V001](jobs/J003/V001.md) fail (vacuous stamp over a caller base; covers missing imports), [V002](jobs/J003/V002.md) fail (negative stamp tests passed for the wrong reason), [V003](jobs/J003/V003.md) pass; attempts A001-A003. Second correction round and release-package option b approved by the operator 2026-11-30.
- `tests/verification-covers.mjs` checks every row against its test import closure (279 gaps fixed); release-package is a declared exemption.
- Sizing miss: M with one correction round planned; it needed two, because the covers became load-bearing.
