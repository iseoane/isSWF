# I0123: Test time margin, whole-job merge risk and reviewer file access

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-22: Created from proposals P1, P2 and P3 of the joint I0122 and I0111 retrospective (`.factory/retrospectives/2026-12-22-i0122-i0111.md`). The coordinator asked whether the operator accepted the three, to be grouped in a small initiative of three jobs, and said that P3 widens what a reviewer can read. The operator answered "Ok". This accepts the proposals and the wider read access of P3; it is not recorded as a start of the jobs.
- 2026-12-22: Asked "¿Arranco la I0123 completa, incluida la fusión si las revisiones y CI pasan?", the operator answered "Dale". This starts every job of I0123, their integration and the merge of the initiative's pull request included. (Corrected the same day: this entry also said that the start approved the flagged gate files of each brief; the question had not mentioned them. The next entry holds that approval.)
- 2026-12-22: `isswf-integrate` refused J001 with `gate-tamper-flagged` (`workflow`, `quality`, `check-tool`, `test-assertions-removed`), because the coordinator had not asked the V001 reviewer for the exact tokens. Shown the flagged files, the lower budgets and the unchanged count of 315 assertions, the operator chose "Aprobar toda la I0123": the J001 flags are approved, and those of J002 and J003 too when their review passes and finds no check weakened.
- Operator 2026-12-22: retrospective skipped at close. The operator decided it at the start: "De esta no hagas retro por ser muy pequela".

## J001

- Status: completed
- Size: S, one test file split in two and its registrations
- Objective: Split `tests/isswf-review-prepare.mjs` into two scripts so that machine load no longer decides whether a green head passes its time budget
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Two scripts together keep every scenario and assertion of the current one. Both are registered wherever the current one is: `tools/check-quality.mjs`, `.factory/verification.json`, `tooling/quality/test-budgets.json` and `.github/workflows/quality.yml`. No timeout, share limit or total spawn budget is raised, except for process starts that the shared setup needs twice, with the measured number stated. In a full check each script stays at or under 60 % of its time limit.

### Evidence

- Pending.
- V001 pass at be2dd6c6; job tier stamped; all 315 assertions kept in two scripts of 15 s each
- merge risk: high (V001)

## J002

- Status: completed
- Size: XS, one rule in the instructions
- Objective: Every review round, a delta round included, grades merge risk for the whole job, because the merge risk gate reads only the last review
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The merge risk section of `.agents/skills/isswf-pr/references/risk-assessment.md` and the matching sentence of `.agents/roles/references/review.md` say that each round grades the whole job from the brief's base, uses earlier rounds for the parts that did not change, and keeps an earlier mechanical floor while its cause remains. No other text of the reviewer role or the templates contradicts them. The gate code does not change.

### Evidence

- Pending.
- V001 pass at 1cbcdf23; job tier stamped at 5fea91cf; F1 corrected in J003
- merge risk: medium (V001)

## J003

- Status: completed
- Size: S, one more brief field in the reviewer's content allowlist
- Objective: A bound reviewer can read the files that the brief's "Impact map" names in backticks
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `reviewBindings` in `tools/git-evidence-bindings.mjs` adds the backticked paths of the brief's `Impact map` field, read at the checkpoint, with the parser that `Referenced input paths` already uses. They pass the same path validation, must exist at the base or the candidate, and come after the referenced inputs within the 64-path limit; a long map never makes a bound review unbound. Any other path stays refused. Tests cover both, and the guides that describe the allowlist say it in both languages. The merge risk line of `.factory/templates/review.md` allows evidence from an earlier round for unchanged parts, as the rubric does (J002 V001 F1).

### Evidence

- Pending.
- V001 pass at 26ac79b9; job tier stamped at 822be47d; PR #98 merged as 7003ea9e with green CI on Linux and Windows; close verification 92 passed at 7003ea9e
- merge risk: medium (V001)

## Proposals

- None.
