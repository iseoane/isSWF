# I0119: Review evidence fixes from the I0117 and I0114 retrospective

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-20: The joint retrospective `.factory/retrospectives/2026-12-20-i0117-i0114.md` returned proposals R1-R3; the coordinator adopted each after checking its source. Asked whether to accept them and where, the operator answered "1 ok a todas". The coordinator places them in a new initiative rather than I0118, whose topic (retrospective-warning backlog) is unrelated. Preparation only: no job starts without the operator's start. Jobs run serially in plan order.
- 2026-12-20: Asked "¿Arranco I0119 por J001, o prefieres antes preparar I0118?", the operator answered "Ok 119". The coordinator reads this as the start of I0119: every job runs in plan order through review and integration into `initiative/I0119`, then one pull request to `main`. J001's cause was established from four review streams before its brief (brief-r1 Objective).
- 2026-12-20: J001 changes the launch of a read-only Claude reviewer (`tools/isswf-dispatch-core.mjs`), which `REVIEW.md` reserves for the operator, and J002 and J003 change check tools (`isswf-review-prepare`, `review-checks.mjs`), so `isswf-integrate` will likely refuse each with `gate-tamper-flagged`. Asked "¿Apruebas integrar J001, J002 y J003 con `--gate-tamper-approved`, incluido el cambio de lanzamiento del revisor de J001?", the operator answered "Aprobado". The coordinator passes `--gate-tamper-approved` for every I0119 job once its review passes.
- 2026-12-20: Every job is integrated into `initiative/I0119` and pull request #93 is open to `main`. Asked "¿apruebas fusionar el PR con `isswf-integrate initiative` y cerrar J003 a mano con la verificación de cierre?" once CI is green, the operator answered "Ok".
- Operator 2026-12-20: retrospective skipped at close. Answer: "no 119 sin retro".

## J001

- Status: completed
- Size: S, reviewer launch configuration and a test
- Objective: A Claude reviewer can call the bound git-evidence tools without ToolSearch, or the dispatch fails loudly when they would load deferred (retrospective R1)
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The cause of the deferred loading (I0117 J006 V002, I0114 J003 V003) is shown with evidence; a Claude reviewer dispatch exposes the three bound evidence tools as callable, or the launch refuses before the review with a clear code; a test covers it; Linux and Windows paths considered.

### Evidence

- A001 RED bb656f22 GREEN ee2f30e9 (hand replay: RED assertion failure 31 s, GREEN pass 60 s; handoff replay hit the host-tests ENOENT that J003 fixes). V001 pass (Claude opus), F1 known-limit (live check at J002 V001), F2 not-material. Job tier at 7d470a8f passed (105 s).
- merge risk: medium (V001)

## J002

- Status: completed
- Size: S, one report in isswf-review-prepare and its test
- Objective: isswf-review-prepare reports, without refusing, a candidate that has no job-tier stamp (retrospective R2)
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Preparing a review for a candidate without a job-tier stamp reports it in the output and the handoff, naming `isswf-verify --tier job`; a candidate with the stamp reports nothing; preparation never refuses for it; tests; docs in both languages where the output is described.

### Evidence

- A001 RED f429ce3a GREEN e2e233ab (handoff replay: RED assertion-failure, GREEN passed). V001 pass (Claude opus, dispatched from a factory root on initiative/I0119 holding J001; the reviewer called the bound evidence tools directly, no ToolSearch, confirming J001 F1 live), F1 not-material. Job tier at c85611ee passed (143 s).
- merge risk: low (V001)

## J003

- Status: completed
- Size: S, replay worktree dependencies and a test
- Objective: The RED/GREEN replay worktree shares the project's locked installs, as the review worktree does (retrospective R3)
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A replayed test that needs `tooling/host-tests/node_modules` runs in the scratch worktree instead of failing with ENOENT; a lockfile mismatch is reported as an infrastructure outcome, not linked; the scratch worktree is still removed on every path; tests.

### Evidence

- A001 RED acee4085 GREEN 12874ad7 (handoff replay: RED assertion-failure, GREEN passed). V001 pass (Claude opus), F1 not-material (disclosed `verification.json` covers addition); `tests/review-checks.mjs` spawn budget 77 -> 93 (Linux observed). Job tier at f77338b4 passed (232 s). Initiative tier at 09cc88f8 passed (90 checks, 392 s); PR #93 merged at 23a7f615 on green CI (Linux and Windows); close verification at 23a7f615 passed (90 checks, 295 s).
- merge risk: medium (V001)
