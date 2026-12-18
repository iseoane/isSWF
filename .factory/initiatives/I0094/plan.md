# I0094: Job-tier verification runs the global test checks

Type: enhancement

Integration: per-job-pr

## Objective and authority

CI repeatedly found defects that only the full quality run sees: I0093 J002 and J007 exceeded their spawn budgets (`tools/check-test-budgets.mjs`) and J003 created a raw fixture repository (`tests/fixture-repositories.mjs`), each after the job's focused checks and reviews passed. When a job's diff touches `tests/`, the job-tier verification (`tools/isswf-verify.mjs --tier job`) runs those global test checks, so the defect is caught before the first review. Operator 2026-12-08: "Añadelo en otra iniciativa". Operator 2026-12-08 added the I0093 retrospective proposals as J002-J006 ("Añadelo a la iniciativa que ya tenemos abierta"). Operator 2026-12-12 added the I0095 retrospective proposals P1-P3 as J007-J009 and started the initiative ("las mejoras propuestas de la retro añadelos a i0094 y la atacas"); P4 proposed no change and is not added.

## Decisions

- 2026-12-12: operator started the initiative with J001-J009 in scope.
- 2026-12-12: operator added J010, the identities-pr.yml startup failure.
- 2026-12-12: operator added J011, job size XS handled by the coordinator; all other jobs keep sizes S, M or L.
- 2026-12-12: operator added J012, reviewer on Pi with `openai-codex/gpt-6.2-sol`/`high` through `isswf-pi-launch`; reviews stay on Claude `opus`/`medium` until J012 merges.
- 2026-12-12: operator added J013 (XS), `tests/bun-release.mjs` cleans its temporary directory on failure and interruption ("Si al test de bun que limpie").
- 2026-12-12: operator approved disabling the `identities-pr.yml` workflow (`gh workflow disable`, reversible with `gh workflow enable`) because its startup_failure on every PR sends failure mail; J010 re-enables it once fixed.
- 2026-12-12: J010 cause found: GitHub restricts `pull_request_target` on public repositories by default (probe run 49025982505). Operator chose "Retirar el auto-cierre": remove `identities-pr.yml` and the probe, keep the Actions setting unchanged; the required Identity guard check already blocks merging. Acceptance revised (brief r2).
- 2026-12-12: J010 V002 F1 (the Identity guard checks commit identities, not the opener login): operator chose "Login en Identity guard": the required Identity guard job also checks the opener login with the base checker. Acceptance revised (brief r3).
- 2026-12-13: operator added J014 ("Adelante con tu propuesta"): a coordinator override with operator authority also excuses code in the coverage check.
- Operator 2026-12-13: retrospective accepted ("ok, cuando acabes haz /isswf:isswf-retrospective"); record `.factory/retrospectives/2026-12-13-i0094.md`.
- 2026-12-13: J014 V003 F1/F2 accepted as known limits by the operator ("Aceptar como límite"); documented in the operations guides and the handoff skill.
- 2026-12-13: J014 V001 F3: the coordinator includes `.agents/skills/isswf-handoff/SKILL.md` in J014's scope; it was the last statement that an override never excuses code.

## J001

- Status: completed
- Size: S
- Objective: `isswf-verify --tier job` selects `node tools/check-test-budgets.mjs` and `node tests/fixture-repositories.mjs .` whenever the diff changes a path under `tests/`.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A diff that changes `tests/` selects both checks in the job tier, and a diff that does not leaves the selection unchanged; the selection is derived from the verification manifest, not hard-coded in prose; tests cover both cases on Linux and Windows CI; `docs/en/development.md` and its Spanish mirror describe it.

### Evidence

- V001 pass; PR #22 merged as f88ebe77 after green CI run 48977678110

## J002

- Status: completed
- Size: M
- Objective: `tools/review-checks.mjs` can run a listed command in a temporary detached worktree at a named commit and records that commit next to the command, so a RED at an earlier commit is bound like the other checks.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A spec entry naming a commit runs there and the block records the commit; the candidate checkout stays clean and the temporary worktree is removed, also on failure or timeout; tests on Linux and Windows CI; operations docs en/es.

### Evidence

- V001 fail (F1, F2 fixed in A002), V002 delta pass; PR #25 merged as 73c35203 after green CI run 48981205570

## J003

- Status: completed
- Size: M
- Objective: When the previous review's convergence advice names checks, review preparation runs each one and binds it to the candidate, or records why it was skipped.
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Named checks from the prior review appear in the handoff's `isswf.review-checks` block or with a recorded skip reason; a review with no named checks is unchanged; tests and docs en/es.

### Evidence

- V001 fail, V002 fail, V003 pass (F1 not-material); merge from main resolved a conflict with the remerge diffs, reviewed in an operator-authorized fourth round V004 pass; PR #31 merged as 9ada9575 after green CI run 49019952403 (Portable checks rerun after two 60 s timeouts in tests unrelated to J003).

## J004

- Status: completed
- Size: S
- Objective: A delta review whose range contains a merge of the base branch carries the merge's `git show --remerge-diff` in the handoff, so the reviewer sees the conflict resolution apart from already reviewed work.
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The handoff lists a remerge diff per merge commit in the range and none when there is no merge; tests and docs en/es.

### Evidence

- V001 pass with suggestions (F1, F2 fixed in A002), V002 delta pass; PR #28 merged as 015b200e after green CI run 49015019527

## J005

- Status: completed
- Size: S
- Objective: A check refuses packaged text under `.agents/skills/` that runs a factory tool as a bare `node tools/` path instead of `node <factory-root>/tools/`.
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The check fails on a bare invocation and passes on the factory-root form; it runs in the quality checks; tests cover both cases.

### Evidence

- V001 Standards inconclusive (evidence only, resolved), V002 pass; PR #24 merged as c4c7f5e8 after green CI run 48978467549

## J006

- Status: completed
- Size: S
- Objective: The reviewer dispatch asks for the review template's field shape with bare identity values and a bare aggregate verdict, and the coordinator writes V records with `isswf-record-new review-from`.
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator review-dispatch reference states both; a report that adds notes to Base, Candidate or the aggregate verdict is refused by `review-from` with a named field; tests and docs en/es.

### Evidence

- V001 pass (S1, S2 fixed), V002 delta pass; PR #23 merged as 4e63f6cb after green CI run 48978352918

## J007

- Status: completed
- Size: S
- Objective: `isswf-review-prepare prepare` creates a detached worktree at the candidate for an Agent-tool reviewer and names it in its `promptLines`, so the reviewer reads files at the exact candidate.
- Depends on: None
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The prompt lines name a detached worktree whose HEAD is the candidate; an existing one at the same candidate is reused and one at another commit is refused; how it is removed is documented; tests on Linux and Windows CI; docs en/es. Source: I0095 retrospective P1.

### Evidence

- V001 fail (F1, F2 fixed in A002), V002 delta pass; PR #26 merged as 9c0cba6e after green CI run 48981702684

## J008

- Status: completed
- Size: S
- Objective: `.factory/verification.json` maps `tools/isswf-handoff.mjs` and `tools/isswf-review-prepare.mjs` (and their tests) to `tests/isswf-handoff.mjs` and `tests/isswf-review-prepare.mjs`, so job-tier verify runs them.
- Depends on: None
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A diff changing either tool selects its test in `isswf-verify --tier job`; manifest checks pass. Source: I0095 retrospective P2.

### Evidence

- V001 pass; PR #21 merged as 6ac7e039 after green CI run 48977528830

## J009

- Status: completed
- Size: M
- Objective: `isswf-record-new review-from` accepts a report path that is a symlink, normalizes an older limits label and a non-ISO review timestamp, and record-check messages show the exact accepted resolution form.
- Depends on: J006
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each of the three inputs produces a valid record instead of a refusal; a resolution in the wrong form is refused with a message quoting `<ID> <state>: reason`; tests on Linux and Windows CI; docs en/es. Source: I0095 retrospective P3.

### Evidence

- V001 fail (fixed in A002), V002 delta pass; PR #27 merged as 3b228145 after green CI run 48982337721

## J010

- Status: completed
- Size: S
- Objective: no workflow uses `pull_request_target`, so no pull request shows a `startup_failure` identities run; a pull request from a disallowed login cannot merge because the required Identity guard check fails, and the guides say so.
- Depends on: None
- Brief: [brief-r3.md](jobs/J010/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- r3: `.github/workflows/` holds no `pull_request_target` workflow; the required Identity guard fails on a pull request whose opener login is not allowed (base checker, read-only token); `docs/en|es/development.md` describe that, with no automatic closing; the cause is recorded. Source: operator 2026-12-12 ("Retirar el auto-cierre", "Login en Identity guard"). Superseded r1: a new pull request shows the identities job completed.

### Evidence

- Cause: GitHub restricts `pull_request_target` on public repositories by default (probe run 49025982505). V001 inconclusive (probe, override), V002 fail (F1, fixed in A003), V003 fail (F2, fixed in A004), V004 fail (F3, fixed in A005), V005 delta pass; PR #37 merged as 0bd43a4c after green CI run 49076741840; Identity guard ran the opener-login check on that PR.

## J011

- Status: completed
- Size: S
- Objective: plans accept job size `XS` for a change to one file of about 20 lines that changes no contract, permission or record format; the coordinator implements an XS job itself, without a worker, runs its focused checks and keeps one independent review round.
- Depends on: None
- Brief: [brief-r1.md](jobs/J011/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-status` reads a plan with an `XS` job; the coordinator skill states the XS rule (one file, about 20 lines, no contract, permission or record-format change; coordinator implements; focused checks; one independent review round); glossary en/es; tests on Linux and Windows CI. Source: operator 2026-12-12 ("esos serian XS (con la regla que propones) y el resto los seguimos considerando como S").

### Evidence

- V001 fail (F1 stale XS text, F2-F4 fixed in A002), V002 delta pass; PR #30 merged as 75b1e279 after green CI run 49017283395

## J012

- Status: completed
- Size: M
- Objective: `tools/isswf-pi-launch.mjs` launches the `isswf-reviewer` Pi profile read-only, with the git evidence extension bound to the review handoff, and the reviewer's Pi selection becomes `openai-codex/gpt-6.2-sol`/`high`, routed from Claude through the launcher.
- Depends on: None
- Brief: [brief-r1.md](jobs/J012/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-pi-launch --agent isswf-reviewer` runs the reviewer profile with only its read-only tools and the git evidence extension, refuses a task without the review prompt references the dispatch guard requires, and its final message is the review report; `.factory/dispatch-selection.json` sets the pi reviewer to `openai-codex/gpt-6.2-sol`/`high` and routes `isswf:isswf-reviewer` to `pi-launch`; tests on Linux and Windows CI; docs en/es. Source: operator 2026-12-12 ("cambia el reviewer a pi con gpt-6.2-sol high"; provider openai-codex; Claude reviews until this job merges).

### Evidence

- V001 fail (F1-F4 fixed in A002), V002 pass (N1 fixed by the coordinator, N2 and N3 not-material), V003 delta pass; PR #32 merged as d35a5bc8 after green CI run 49021081554. Reviews now route to Pi; no live Pi reviewer run observed yet.

## J013

- Status: completed
- Size: XS
- Objective: `tests/bun-release.mjs` removes its temporary directory when it fails or is interrupted, not only when it passes.
- Depends on: None
- Brief: [brief-r1.md](jobs/J013/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A failed or interrupted (SIGINT, SIGTERM) run of `tests/bun-release.mjs` leaves no `isswf-bun-release-*` directory unless `ISSWF_KEEP_BUN_RELEASE=1`; a passing run is unchanged; Linux and Windows CI green. Source: operator 2026-12-12 ("Si al test de bun que limpie").

### Evidence

- V001 inconclusive (parent-only SIGTERM check run, no fixture left; F1, F2 fixed in A002), V002 delta pass; PR #33 merged after green CI run 49021456307.

## J014

- Status: completed
- Size: S
- Objective: a coordinator override line that names a commit and carries operator authority (`Authority: operator <date>` and the quoted decision) excuses that commit in the coverage check even when it changes code; without that authority an override still excuses documentation only.
- Depends on: None
- Brief: [brief-r1.md](jobs/J014/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-handoff coverage` lists under `overridden`, with operator authority, a code commit named by an override line with `Authority: operator <YYYY-MM-DD>` and a quoted decision; the same line without that authority still leaves the code commit `uncovered`; tests cover both; operations guides en/es describe it. Source: operator 2026-12-13 ("Adelante con tu propuesta").

### Evidence

- V001 and V002 fail (fixed in A002, A003); V003 fail with F1/F2 accepted by the operator as documented known limits ("Aceptar como límite", 2026-12-13); PR #38 merged as 3bf0322e after green CI run 49078998662

## Proposals

- J008 V001 F2: add verification-manifest entries for the four handoff coverage tests. Resolved: all four are in the verification checks (see I0096 close-verification.json); confirmed 2026-12-18 in I0108.
