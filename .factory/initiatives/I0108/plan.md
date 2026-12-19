# I0108: Workflow review

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-18: Operator asked to walk the coordinator workflow stage by stage, asking per stage what the coordinator does, which resources it uses and which guards enforce it. After stage 1 (intake) the operator observed that interviews and researchers are almost never selected and that already-existing code is often missed. Evidence: in the committed briefs `isswf-interview` is declined about 57 times and never selected (48 times "acceptance is written"); `roles/researcher` is selected in 2 briefs. Operator: "crear una iniciativa de revision de flujo, vamos a meter en ella lo que salga de la revision que vamos a hacer". This records the initiative and its proposals; it starts no job.
- 2026-12-18: Operator: "estas metiendo todo a proposals cuando deberian ir a la iniciativa... deberian ser jobs de la iniciativa". The review findings are jobs J002-J009 of this initiative, not proposals; P2 (impact map) and P5 (reading map and quality inventory) are one job, J003. Each job is pending until the operator starts it.
- 2026-12-18: Operator asked whether workers really apply the principles and references when they should. Evidence: in the I0104-I0107 attempt records, every Required-resource consumption entry is self-reported (93 mentions, none observed from a trace); reviews often record the selected-method assessment as "not re-run" and two leave it empty. J009 is the trace check of reads; J010 makes the per-resource application statement mandatory.
- 2026-12-18: Stage 4 (review): the Claude reviewer has no shell and reads only the handoff files, so it cannot see consumers outside the diff, and it reruns nothing beyond what review-prepare replays. Operator: "ok a añadir j011 y j012". The reviewer effort (opus/low) was raised as an operator configuration question, not a job.
- 2026-12-18: Asked whether to raise the Claude reviewer effort from low to medium. Operator: "en su momento ponerlo a medium o low no parecia haber gran diferencia". Kept at opus/low.
- 2026-12-18: Stage 6 (closing): I0104, I0105, I0106 and I0107 closed without the closing.md retrospective decision line; only I0103 has one. Operator: "si" to J018.
- 2026-12-18: Asked about a pasted proposal (every agent PR with overview, before/after screenshots, risk level, security and performance audits; auto-merge the low-risk ones). Coordinator view: the PR structure and author risk already exist in isswf-pr; blanket audits become boilerplate; author-declared risk must not drive auto-merge (J013-J017). Operator: "recuerda que esto es una factoria, panel o web y si es posible app de escritorio si estamos en una app de esos estilos, si han tenido cambios esteticos". Added J019 for before/after captures in target projects with a visual surface.
- 2026-12-18: Stage 7 (retrospective): `isswf-misses ledger` holds one kind, ci-only (10); operator-found defects, later fixes and reverts are not recorded; the gaps found in this review (interview never selected, planner never used, self-reported consumption, missing close lines) were not found by any retrospective; the coordinator reviews its own decisions. Operator: "ok añadelos" to J020-J022.
- 2026-12-18: 15 open proposals in I0076, I0091, I0092, I0094, I0095 and I0103 were never brought to the operator at close, although `references/closing.md:17` requires it; nothing checks it. Operator: "ok" to J023 and to reviewing the open proposals one by one.
- 2026-12-18: Proposal review: I0076, I0092 (two), I0094 and I0095 (per-stage evaluation) were already resolved and are marked; I0091 release notes and I0095 user-level skills discarded by the operator; I0095 paragraph split becomes J024 (operator: "ok a lo que me dices").
- 2026-12-18: I0103 proposals: four already resolved and marked; report heading on the preface line becomes J025 and the Windows acpx startup timeout becomes J026 (operator: "ok").
- 2026-12-18: future-actions review: the policy-driven merge gate is covered by J013-J016 and the reviewer regression set by J017 and J020, so both leave `docs/en/future-actions.md`; the gate tamper guard becomes J027; formatting becomes initiative I0110 (operator: "el formatting metelo en una nueva iniciativa", "ok a tu sugerencia del resto"). Formal verification, numeric quality gates and the optional refactor stay as future actions.
- 2026-12-18: The records push guard refused the records push because of `docs/en/future-actions.md`. Operator: "ese future-actions.md deberia constar como doc y aplicarle lo mismo que a initiatives". Direct change outside the jobs: the guard accepts the proposals page and its Spanish mirror as regular files; these records reach main through one pull request.
- 2026-12-18: Operator: "arrancamos ya I0108, de la que mas nos reporte/acelere/mejore a la que menos". Order by leverage: (1) J003 impact map and quality inventory, the root of missed existing code; (2) J011 review handoff with consumers and tests; (3) J027 gate tamper guard; (4) J025, J023 and J018, small guards that stop lost work; (5) J020, J021, J022 miss and usage measurement; (6) J002, J007, J004, J010, J012 methodology guards; (7) J008, J009, J005, J006 dispatch and memory guards; (8) J013-J017 merge risk chain; (9) J024, J019, J026 (operator verifies J026 on Windows). Jobs with no shared files may run in parallel.
- 2026-12-18: Operator: "si podemos paralelizar no te lo pienses, sin tumbar la maquina pero dale con todo". First batch in parallel: J003, J011, J020, J025, J027 (no shared files). `initiative/I0108` starts from the head of PR #77 (d7c9af77) so the job worktrees hold their briefs; it syncs with `main` once #77 merges.
- 2026-12-18: Operator: "ok pues adelanta j009". J009 starts now as a sixth worker; it shares `tools/isswf-dispatch-core.mjs` with J011, so both keep their edits local.
- 2026-12-18: Operator: "Ok" to adding J029 (unfilled V record blocks every plan commit) and J030 (gate ignores reviews on the pushed branch until merge), both found while running this initiative.
- 2026-12-18: Triage of issue #78 (review dispatch refused under `core.hooksPath`). Operator: "ok" to J031 with the narrow fix (drop only `core.hookspath` from the refused keys) and to posting the triage on the issue.
- 2026-12-18: Triage of issue #79 (integrate crashes on a foreign `allowed-identities.json` schema). Operator: "ok metelo como otro job": J032 for the clean refusal, J033 for an isSWF-owned allowlist location.
- 2026-12-18: Operator: "Ok pues adelantalo": J029 starts now, ahead of the order, because an unfilled review record blocked plan commits four times this session.
- 2026-12-18: Operator: "Dale" to J034: the record templates state every rule the checkers enforce (most of the coordinator's manual record fixes this session came from rules the templates do not state).
- 2026-12-18: Operator asked to keep the machine busy ("solo hay 1 agente corriendo ahora mismo no?"). Next batch: J030, J031 and J032 start now; J018 and J023 wait for J029 because all three edit the plan commit guard.
- 2026-12-18: Operator: "ok probemos con un opus low??". Then "o opus medium?" and "ok" to one of each: J018 A001 runs on Opus low and J023 A001 on Opus medium, through the per-call `Override: model=<m> effort=<e>` task line; Sonnet medium stays the selection. Compare review rounds, method findings and cost with the Sonnet attempts of this initiative before changing `dispatch-selection.json`.
- 2026-12-18: Operator: "lo que pasa que es el mismo modelo y esfuerzo que el revisor" and "ok prueba asi": J018 runs Opus low with an Opus medium reviewer (per-call override), J023 Opus medium with the usual Opus low reviewer. Both start now, beside J029 on the same guard; each keeps its condition in its own function.
- 2026-12-18: Operator: "ok apunta el j035": J035 makes the Override line reach the launch (found starting the Opus trial; J018 and J023 run through `--selection` files instead). Operator then: "Abría que darle opción no?": J035 also gives `isswf-review-prepare` the choice, because the J018 review record would otherwise state the selection's Opus low while Opus medium ran.
- 2026-12-18: Operator: "quizaz podriamos crear un estdo pendiente de PR, y marcarlos en el panel tambien en otro color... asi no parece que esten abiertos y trabajando en ello". J036: a derived ready-to-integrate state, read from the records like `in-review`, with its own pane color. Operator then: "en el panel los que esten en ready deberian aparecer colapsados ok?": ready jobs are collapsed in the pane.
- 2026-12-18: J023 V001 and J032 V001 failed only on `git diff --check` (trailing space after the "Required red/green commit pairs" label in A001; the same in J009, J018, J020); workers report the check clean without the base range. Coordinator removed the spaces inline (i0108-j023 72198fc2, i0108-j032 540e4664). Operator "Ok" to J037: a mechanical check instead of prose.
- 2026-12-18: Worker model comparison (J018 Opus low $2.51, 3 blocking incl. a false record line; J023 Opus medium $4.11, 0 content blocking; Sonnet medium 9 jobs $0.18-1.57, 2 first-round passes). Operator "ok": Sonnet medium stays the default worker; Opus medium for size M or design-heavy jobs. J018 V001 F2 option (a): the retrospective cutoff becomes a per-project setting. Coordinator correction records J023/J032 A002 and J009/J027 A003 (mechanical fixes; J027 gate-tamper pairs replayed by the coordinator) and delta reviews J009/J020/J027 V003, J023/J032 V002; J018 A002 with Sonnet medium.
- 2026-12-18: J018 V001 F7: operator "no lo recuerdo" whether a retrospective was proposed at the I0106/I0107 close; the `Coordinator 2026-12-18: retrospective skipped at close (no answer).` lines stay. J030: operator "si lanzalo": a worker finishes A001 (job-tier verify and commit), no code change.
- 2026-12-18: Operator "Ok a los jobs pendientes" (J033-J037). J035 and J037 start now (Sonnet medium). J034 waits for J037 (same templates and record check); J036 waits for J018 to integrate (same plan-core, status and pane code); J033 needs the operator interview on the allowlist location first.
- 2026-12-18: J037 V001 passed (2 suggestions: ref names with a slash are refused as unbound, not material; A001 truncated the red/green label, folded into J034). J034 starts on the J037 head.

- 2026-12-18: During the I0108 workflow review (stage 5, integration) the coordinator observed that the LOW/MEDIUM/HIGH risk that decides whether a job merges under the standing permission is the coordinator's own unrecorded judgment, and proposed a check (I0108 J013). Operator: "lo del juicio lo tratare a futuro". The operator then asked to evaluate Warp's merge-risk page (https://www.warp.dev/merge-risk and its skill warpdotdev/common-skills `.agents/skills/merge-risk/SKILL.md`: Alignment, Impact x2, Verification x2, Rollback cost x1.5, Error detection; weighted mean, low < 1.5, medium < 2.25, high >= 2.25), the Claude Ship post (https://claude.dev/blog/the-work-after-you-open-a-pr/: Claude Approvals path rules, strictest rule wins, no-override human paths, observe before enforce) and Claude Code's eval-builder. Coordinator recommendation: the independent reviewer scores merge risk with an adapted rubric, mechanical floors from machine-readable person-only paths cannot be lowered, `isswf-integrate` reads the risk from the review record, observe mode first; Claude Approvals, /ship and /steward stay outside the factory (Claude-only, cloud, billed, no Windows watch). Operator: "añadelo como inicitiva no?", then "perdon queria decir como jobs de la 108": the merge-risk work is jobs J013-J017 of I0108 (the briefly created I0109 was removed before publication). Each job is pending until the operator starts it.
- 2026-12-18: Reserved: `REVIEW.md` and grant or authority code are operator-reserved changes; J013 and J016 touch them and need the operator's approval at integration even under an initiative start.
- 2026-12-18: Operator: "Lo de isswf-review-prepare si nuevo job" and "Y la regla del sha también": J038 (intermittent `handoff-exists` in `tests/isswf-review-prepare.mjs`) and J039 (the "at <sha>" rule of `recorded-checks-other-code` reads only check entries and says so) start now on the J034 head. Operator: "El 030 hazle el merge": blocked, because `isswf-integrate` reads the plan and records from `origin/main` and they reach main only with pull request #77, whose coverage check needs J030.
- 2026-12-18: Operator "1 a, 2 aprobado, 3 B, 4 ¿?, 5 ok, 6 todo lo de Windows al final si no sirve el ci": (1) the I0108 records reach `main` now as one records-only commit under the records-only direct push grant, replacing the single-pull-request route of the decision above, so pull request #77 coverage finds the J028 reviews and J030 can integrate; (2) J011 approved although it touches `.agents/roles/reviewer.md`; (3) J033 keeps its allowlist in a file under the state directory; (4) the reserved-path question for J013 and J016 is explained again; (5) J017 may use the billed eval-builder; (6) Windows verification (J026 and any other) runs at the end, and only where CI on Windows does not cover it.
- 2026-12-18: Asked whether J013-J016 start in their turn with the operator approving each before integration, operator: "Si la memoria no da ve más despacio": they start in their turn and integrate only after the operator approves; parallel work is limited by free memory (a worktree preparation was killed at exit 137 with three workers running), so no new worker starts while three are running.
- 2026-12-18: Six reviewed jobs (J018, J032, J029, J003, J020, J027) could not integrate (`not-stamped`): their workers reported a passing job tier, but the run withheld the stamp (a dirty or untracked working tree, reported only on stderr) and the run still exited 0. Operator: "lo de que las verificaciones queden sin sello no lo podemos solventar para que deje de pasar? E intenta integrar lo que llevemos completado": J040 added; a verification-only worker run per job stamps the six, one at a time. Operator "Ok" to the rebase plan for J009, J011, J025 and J039 (conflicts with the integrated jobs), with one more review round for J009.
- 2026-12-18: J033 V001 passed and J033 is integrated. Its F1 (a legacy `.github/allowed-identities.json` that does not parse now disables the identity check instead of refusing): asked whether to add a correction job or document the behavior, operator: "Ok": J041 added and started on the initiative branch tip.
- 2026-12-18: J009 V004 and J011 V003 were inconclusive only because the review worktree lacked acpx, so `tests/isswf-dispatch.mjs` never ran there; the coordinator then observed it passing at both candidates (3c5d7a7d, f3f42d26). Asked whether to accept on that or run one more review round, operator: "Ronda de revision": one more round each (J009 round 5, J011 round 4) with the host-test dependencies linked into the review worktree so the handoff replays the check. The operator also authorized and the coordinator merged PR #77 (2b3fbd20).
- 2026-12-18: J011 widens the reviewer read policy and content allowlist (`tools/git-evidence-bindings.mjs`, REVIEW.md "Grant and authority code"). Asked to approve its integration after V004 passed, operator: "Ok": approved.
- 2026-12-18: Asked whether J040 goes first once the finished jobs are integrated, and whether to add a job so review preparation has the host-test dependencies, operator: "Ok y ok, y luego haría 1 a 1 cada Job para que no se pisen y podamos pushearlos sin conflictos": no new job starts until the finished ones are integrated; then J040 first, J042 added; from then on one job at a time, each based on the initiative tip and integrated before the next starts.
- 2026-12-18: J040 changes `.agents/roles/worker.md` (REVIEW.md: role profiles need a person). Asked to approve its integration once review passes, operator: "Ok": approved.
- 2026-12-18: Asked which remaining jobs need the operator's separate approval (J013 changes REVIEW.md, J016 adds an integration refusal gate, J041 refuses integration on a broken legacy identity allowlist), operator: "Tienes todos aprobados": J013, J016 and J041 are approved for integration once their review passes and their job-tier stamp is on the head.
- 2026-12-19: Asked which open items its "Ok" covered, operator chose: J017 waits until observe-mode data exists; J043 (record check refuses an empty red/green pairs field when isswf-tdd is selected) and J044 (worktree preparation refuses a base behind the initiative tip) are added; the two npx caches are deleted.
- 2026-12-19: Listed the review findings resolved without a code change (cosmetic comments and docs, low-likelihood edge cases, weak tests), operator: "Arregla todos!": J045 and J046 are added to fix them, including J016 S1 in the merge-risk gate and the `loadAllowlist` JSDoc in the identity check; J042 F4 and J011 S1 cannot be fixed (output text cannot tell a typo from a missing install; a RED cannot be produced after the fact), and J010 F4, J016 I1 and J036 I2 stay accepted limits.
- 2026-12-19: Asked whether J046 also adds `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs` and `tests/isswf-worktree.mjs` to the Windows CI job, since they run only on Linux today, operator: "Ok": J046 adds them.
- 2026-12-19: Operator proposed and confirmed ("Correcto") the closing route: after J045 and J046, the code part of J026 (cleanup and slow-start stub test, which runs in the Windows CI job), then a draft pull request `initiative/I0108` to `main` with its CI green on Linux and Windows; only the operator's native Windows check of a real acpx startup timeout stays pending; J017 stays postponed; merge needs that check and the operator's authorization.
- 2026-12-19: J026's acceptance is already met by I0104 J017 (a5a46b9c RED, 78c8b19e fix: the Windows stop repeats until a fresh process list holds none of the run; `tests/isswf-dispatch.mjs`, a Windows CI step, checks with real acpx and a stand-in that a timeout during startup leaves `cleanup: confirmed` and no process). Asked what to do with J026, operator chose "Cerrar con evidencia": J026 closes as already met once the draft pull request's Windows CI passes; the native Windows check becomes optional.
- 2026-12-19: Operator, after trying the initiatives pane: "El j036 ok": J036 (derived `ready` state, its color and fold) accepted.
- 2026-12-19: The full check before the pull request failed in `unrunTests`: `tests/initiative-retrospective.mjs` (J018) and `tests/isswf-record-templates.mjs` (J013) were registered by no check. Asked how to cover the registration commit, operator chose "Revisión rápida": it rides J046 as round 2 (brief r2, worker A002 with the job-tier stamp, reviewer V002), then the pull request opens.
- 2026-12-19: Draft pull request #80 failed on windows-latest in `tests/isswf-handoff.mjs` (a `findConsumers` call resolves `codegraph` from the runner's PATH); within the closing route ("Correcto": CI green on Linux and Windows) it rides J046 as round 3 (brief r3, worker A003, reviewer V003), the last round its brief allows.
- 2026-12-19: The second CI run of #80 failed on windows-latest in `tests/isswf-review-prepare.mjs` (`git worktree remove --force` leaves the dependency worktree's directory, so the next `worktree add` fails). J046 had used its three rounds; asked, operator chose "Ronda 4 de J046": one more round (brief r4, worker A004, reviewer V004).
- 2026-12-19: The third CI run of #80 passed every test that ran on windows-latest, but the `Package and host discovery` job reached its 15-minute timeout. Asked, operator chose "Ronda 5: subir a 30 min": J046 round 5 (brief r5, worker A005, reviewer V005) raises that job's timeout to 30 minutes.

## J001

- Status: completed
- Size: S, coordinator conversation with the operator, records only
- Objective: Review the coordinator workflow stage by stage with the operator and record each finding as a pending job (operator correction 2026-12-18)
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- Every workflow stage (intake, plan and brief, dispatch, review, integration, closing, retrospective) is walked with the operator; each finding is a `## Proposals` entry with its evidence; the operator chooses which proposals become jobs of this initiative.

### Evidence

- 2026-12-18: all seven stages walked with the operator; findings recorded as J002-J027 with the operator's words in `## Decisions`; open proposals of closed initiatives and `docs/en/future-actions.md` reviewed (J023-J027, I0110). Records only; no dispatch; no brief was prepared because the job was the conversation itself.

## J002

- Status: completed
- Size: S, one guard rule and its tests
- Objective: The plan commit guard refuses the interview decline reason "acceptance is written" unless the brief cites an operator decision in the plan's `## Decisions`
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A brief whose `Methodology considered` declines isswf-interview with "acceptance is written" and cites no `## Decisions` entry is refused at commit with a named reason; one that cites an operator decision passes; the coordinator skill says to offer the interview in one line otherwise; en/es docs; focused tests on Linux and Windows paths.

### Evidence

- J002 V001 pass at cf5fc9c0; job tier stamp at e84475e8 (records-only commits after it)

## J003

- Status: completed
- Size: M, brief contract plus a guard check across both hosts
- Objective: Every S-or-larger brief carries an impact map (consumers, existing guards, reusable helpers, tests) and the quality inventory, and the plan commit guard checks both sections are present
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- brief.md and the brief template require the impact map and quality inventory sections; the plan commit guard refuses a new S-or-larger brief without them, naming the missing section; XS briefs are exempt; quality stays a semantic judgment; en/es docs; focused tests.

### Evidence

- V004 pass (delta round 4 for V003 F1); job-tier stamp 2abaf88a, later commits records only

## J004

- Status: completed
- Size: S, record-check sections and tests
- Objective: `record-check` verifies the required result sections of diagnostician attempts (reproduction, causal evidence) and researcher reports (reading map)
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A diagnostician attempt record without a reproduction or causal-evidence section, or a researcher report without a reading map, fails record-check with a named code; complete records pass; en/es docs; focused tests.

### Evidence

- J004 V001 pass at 5035eec2, no findings; job tier stamp at 3445edf1 (records-only commit after it)

## J005

- Status: completed
- Size: S, memory-use hook ordering
- Objective: The memory-use check requires the Engram or Codegraph call before the session's first plan or brief edit, not only somewhere in the session
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A coordinator session that edits a plan or brief before any Engram/Codegraph call gets the note (blocked once in enforce mode) even if it calls them later; a session that calls them first is not reported; observe mode unchanged; Claude hook and Pi extension share the rule; focused tests.

### Evidence

- V001 pass (S1 fixed in A002); V002 delta pass (I1 wrong); worker job-tier verify stamp at 1cd826e2; 2 TDD pairs replayed

## J006

- Status: completed
- Size: S, one dispatch guard condition
- Objective: The dispatch guard refuses a job sized L unless the plan's `## Decisions` records the operator's decision to keep it whole
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Dispatching an L job without a recorded keep-whole decision is refused with a named code on both hosts; with the decision it passes; S and M unaffected; en/es operations docs; focused tests.

### Evidence

- V001 pass (S1, I1 not-material); worker job-tier verify stamp at 48672f26; 1 TDD pair replayed

## J007

- Status: completed
- Size: S, methodology text and trigger table
- Objective: The planner gets a trigger in the coordinator's trigger table and may deliver the impact map
- Depends on: J003
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The trigger table lists the planner with its trigger (several jobs, shared contracts or state, or an M-or-larger job across modules), so `Methodology considered` must decide on it; planning.md and dispatch.md no longer assume the coordinator plans alone; the impact map of J003 may come from a planner or researcher; en/es docs; the methodology guard test covers the new row.

### Evidence

- J007 V001 pass at 823482b5, no findings; job tier stamp at cbb0ab0c (records-only commits after it)

## J008

- Status: completed
- Size: M, dispatch guard change on both hosts
- Objective: The dispatch guard checks itself what the coordinator checks by hand: initiative status `observed`, the named full SHAs exist, and the brief is unchanged since the document-input checkpoint
- Depends on: None
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A dispatch whose plan status is not `observed`, whose checkpoint or base SHA does not exist, or whose brief differs from its checkpoint version is refused with a named code by `isswf dispatch` and the host guards on Linux and Windows; the skill's manual-check paragraph is reduced accordingly; focused tests.

### Evidence

- V001 pass (I1, I2 not-material); worker job-tier verify stamp at d29e910f; review checks all exit 0; 3 TDD pairs replayed

## J009

- Status: completed
- Size: M, dispatch inputs and trace reading for Claude and Pi
- Objective: Dispatch verifies that the task file names every methodology resource the brief selects, and the coordinator's result check verifies from the run trace that the child read each one
- Depends on: None
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf dispatch` refuses a task file that omits the canonical path of a resource the brief marks `selected`; after the run, a command reports each selected resource as observed-read or not-read from `stream.ndjson` for Claude and Pi, and an unread one is reported before review; en/es docs; focused tests without model calls.

### Evidence

- Merged into initiative/I0108, review V005 accepted, job-tier stamp on the head

## J010

- Status: completed
- Size: S, record-check fields and tests
- Objective: `record-check` refuses attempt and review records whose method and reference application fields are empty, so application is always stated per selected resource
- Depends on: None
- Brief: [brief-r1.md](jobs/J010/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- For a brief that selects methods or required references, an attempt record with an empty `Method application report` or `Required-reference application map`, or a review record with an empty `Selected-method evidence assessment`, fails record-check with a named code; each entry names every selected resource with an outcome (observed in candidate with path/line or commit, not applicable with reason); existing records are swept and the count reported; en/es docs; focused tests.

### Evidence

- J010 V002 pass at cbd83232 (V001 F1-F3 fixed, F4 known-limit); job tier stamp at 50d520df (records-only commit after it)

## J011

- Status: completed
- Size: M, review handoff contents and the reviewer read policy on both hosts
- Objective: The review handoff lists the consumers and tests of the symbols the candidate changes, and the reviewer may read them, so a break outside the diff is visible to review
- Depends on: None
- Brief: [brief-r1.md](jobs/J011/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-review-prepare` adds to the handoff the callers and tests of each changed symbol (Codegraph when indexed, a bounded Git search otherwise, with the source named); the reviewer's read policy on Claude and Pi admits exactly those files at the candidate; the reviewer guidance says to assess them; a size bound with a named truncation; en/es docs; focused tests without model calls on Linux and Windows paths.

### Evidence

- Merged into initiative/I0108, review V004 accepted, job-tier stamp on the head

## J012

- Status: completed
- Size: S, review-prepare refusal and brief guidance
- Objective: A semantic review handoff names the checks of the affected behavior, not only of the changed lines, and is refused without any
- Depends on: None
- Brief: [brief-r1.md](jobs/J012/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- brief.md asks for the checks of the affected behavior (including J011's consumers when available); `isswf-review-prepare` refuses a semantic or combined review whose brief names no check, with a named code; mechanical-only flows are unaffected; en/es docs; focused tests.

### Evidence

- V002 pass on a0d9373e (delta from 59119a23); V001 F1 fixed; job-tier stamp at b1dc0e11, records-only commit after it

## J013

- Status: completed
- Size: S, one machine-readable list and its reader
- Objective: The paths that always need a person are a machine-readable glob list that tools can match a diff against
- Depends on: None
- Brief: [brief-r1.md](jobs/J013/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `REVIEW.md` "Always needs a person" carries (or points to) a glob list a shared core reads; a function returns which changed paths match; Linux and Windows path forms; the prose list and the globs cannot drift (a test compares them); en/es docs; focused tests.

### Evidence

- V001 pass (I1, I2 not-material); worker job-tier verify stamp at a5f383a7; TDD pair replayed by the coordinator (RED exit 1 assertion, GREEN exit 0); operator approval recorded in plan Decisions 2026-12-18

## J014

- Status: completed
- Size: M, reviewer methodology, review template and record-check
- Objective: The independent reviewer records a Merge risk section with an adapted rubric and an overall low, medium or high level
- Depends on: None
- Brief: [brief-r1.md](jobs/J014/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The rubric extends the existing `.agents/skills/isswf-pr/references/risk-assessment.md` instead of adding a second one; review.md and the review template add Merge risk: Impact, Verification, Rollback cost and Alignment graded with evidence (Error detection where the project has runtime telemetry, otherwise N/A), the weighting and thresholds stated once, an overall level; record-check refuses a review record without a filled level; existing records are not rewritten; en/es docs; focused tests.

### Evidence

- V001 pass (S1 known-limit, I1 not-material); replay 2 pairs ok; worker job-tier verify stamp on head

## J015

- Status: completed
- Size: S, facts in the review handoff
- Objective: The review handoff states the mechanical risk floors, so the reviewer cannot score below them
- Depends on: J013, J014
- Brief: [brief-r1.md](jobs/J015/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-review-prepare` adds floors to the handoff: a person-only path touched makes the level high; a guard, authority, persisted-key or state-directory change makes Rollback cost at least medium; a missing stamp or a brief-named check without a result makes Verification poor; record-check refuses a review whose level is below its handoff floor; focused tests.

### Evidence

- V001 fail (F1 fixed by A002, F2/I1/I2 not-material); V002 delta pass (F3 not-material); replay 3 pairs by handoff plus 2 risk-floor pairs by the coordinator; worker job-tier verify stamp on head

## J016

- Status: completed
- Size: M, integration gate change with an observe mode
- Objective: `isswf-integrate` takes the merge risk from the job's last review record instead of the coordinator's judgment, observing first
- Depends on: J015
- Brief: [brief-r1.md](jobs/J016/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A `- Merge risk gate: off|observe|enforce` setup line (missing means observe); in observe the command reports the reviewed level and integrates as today; in enforce it refuses a job whose level is not low unless the plan's `## Decisions` records the operator's decision for that job; the level lands in the job's plan evidence; en/es operations docs; focused tests on Linux and Windows paths.

### Evidence

- V001 pass (S1/I2/I3 not-material, I1 known-limit, no Merge risk section: known limit); replay 2 pairs ok; worker job-tier verify stamp on head; operator approval recorded in plan Decisions 2026-12-18

## J017

- Status: pending
- Size: S, measurement over existing records, no model calls by default
- Objective: Measure whether the reviewed risk levels would have flagged the recorded misses, to decide when to move J016 from observe to enforce
- Depends on: J016
- Brief: [brief-r1.md](jobs/J017/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Postponed (operator 2026-12-19) until jobs have been integrated in observe mode with graded merge risk.

### Acceptance

- A report over the initiatives integrated in observe mode compares each job's level with `isswf-misses` (CI failures on reviewed candidates, reverts); it states the misses a low level let through and recommends enforce or more observation; any use of Claude Code's eval-builder or other billed calls needs the operator's separate approval.

## J018

- Status: completed
- Size: S, status reading plus one commit guard condition
- Objective: A closed initiative without its retrospective decision line is reported as pending, and blocks starting another initiative's job until recorded
- Depends on: None
- Brief: [brief-r1.md](jobs/J018/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-status --next`, the initiatives pane and the director report a completed initiative whose `## Decisions` lacks one of the three closing.md retrospective lines; the plan commit guard refuses the commit that sets another initiative's first job `in-progress` while one is missing, naming it; I0104-I0107 get their lines as records-only commits; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review V003 passed, job-tier stamp on the merge commit

## J019

- Status: completed
- Size: M, setup choice, brief and PR contract, review check, capture route per surface on both hosts
- Objective: In a target project with a visual surface (web, desktop app, terminal panel), a change with visible or aesthetic effects carries before and after captures as review and PR evidence
- Depends on: None
- Brief: [brief-r1.md](jobs/J019/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Setup records the project's visual surfaces (globs of the paths that render them) and the capture route for each (for example a browser driver for web, a desktop driver for a desktop app, a terminal capture for a panel), or records that the project has none; a brief whose changed paths match those globs requires before and after captures at the base and the candidate; `isswf-review-prepare` and the isswf-pr description flag a match without captures, and the reviewer assesses them under Spec; a project without visual surfaces is unaffected; no tool is installed implicitly; en/es docs; focused tests without model calls on Linux and Windows paths.

### Evidence

- V002 pass on 9e566222 (delta from b8d6579f), V001 B1/S1/S2/S3 fixed by A002, job-tier stamp on head

## J020

- Status: completed
- Size: M, new miss kinds detected from Git and plan records
- Objective: `isswf-misses detect` proposes misses beyond CI failures: reverts, later fixes of an integrated job's paths, and operator-found defects
- Depends on: None
- Brief: [brief-r1.md](jobs/J020/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-misses detect` proposes blocks for a revert of an integrated job's commit, a later commit that changes paths of an integrated job within a configurable window and whose subject marks a fix, and an operator correction recorded in `## Decisions` against an integrated job; each proposal names its source; the ledger counts each kind; proposals are not written to records without the coordinator; en/es docs; focused tests on fixture repositories.

### Evidence

- Merged into initiative/I0108, review V004 passed, job-tier stamp on the merge commit

## J021

- Status: completed
- Size: S, read-only report over briefs and records
- Objective: A methodology usage report shows, per trigger-table resource, how often it was selected or declined, the repeated decline reasons, and observed versus self-reported consumption
- Depends on: None
- Brief: [brief-r2.md](jobs/J021/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A command over a range of initiatives prints, per resource of the trigger table, selected and declined counts, the most repeated decline reasons, and the observed and self-reported consumption counts from attempt records; the retrospective procedure requires its output in the report; en/es docs; focused tests on fixture records.

### Evidence

- V002 full review pass on 20b6bf23 from a865630f; I1, I2 not-material; job-tier stamp at c9a4a46c, records-only commit after it

## J022

- Status: completed
- Size: S, retrospective procedure and dispatch input
- Objective: An initiative retrospective is analyzed by a researcher from the ledger and the usage report, and the coordinator only adopts or rejects its proposals
- Depends on: J020, J021
- Brief: [brief-r1.md](jobs/J022/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The retrospective profile and procedure dispatch a researcher with the committed retrospective record, `isswf-misses ledger` and the J021 report; the coordinator records adopt or reject with reason per proposal; a session-close retrospective may stay coordinator-run with the reason stated; en/es docs; the dispatch guard accepts the retrospective record as the researcher's input as today.

### Evidence

- V002 pass on c7394c9b (delta from dc08abd1); V001 S1 fixed, I1 not-material; job-tier stamp at 1c81d2bb, records-only commit after it

## J023

- Status: completed
- Size: S, close check and status listing
- Objective: Closing an initiative with open `## Proposals` requires the operator's recorded decision on each one, and `isswf-status` lists open proposals across initiatives
- Depends on: None
- Brief: [brief-r1.md](jobs/J023/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The plan commit guard refuses an initiative close while a `## Proposals` item has no recorded decision (job, future action or discarded, with the operator's words); `isswf-status` without `--initiative` lists open proposals per initiative; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J024

- Status: completed
- Size: S, phrasing only in coordinator resources
- Objective: Coordinator governance paragraphs over 1,400 characters become short separate rules without changing meaning, and the retrospective answer-recording protocol moves to `references/closing.md`
- Depends on: None
- Brief: [brief-r1.md](jobs/J024/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- No paragraph of the coordinator `SKILL.md` or its references exceeds 1,400 characters (today seven do, `review-dispatch.md:18` with 4,942); every rule stays with the same meaning, checked by a reviewer against the old text; en/es mirrors where they exist; `check-docs` passes.

### Evidence

- V001 pass (S1, S2, I2 fixed by A002, I1 wrong: coordinator checked triggerResources); V002 delta pass, no findings; replay 1 pair ok; worker job-tier verify stamp on head

## J025

- Status: completed
- Size: S, report extraction
- Objective: `isswf-record-new review-from` finds the `# Review report` heading when the reviewer's preface ends on the same line
- Depends on: None
- Brief: [brief-r1.md](jobs/J025/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `extractReport` (`tools/isswf-record-new-core.mjs`) accepts a heading preceded by text on the same line, as in a joined dispatch `finalText`, and returns the report from the heading on; a heading inside a code span or quoted text is not taken; focused test with the I0103 J008 V001 shape.

### Evidence

- Merged into initiative/I0108, review V002 accepted, job-tier stamp on the head

## J026

- Status: completed
- Size: S, dispatch cleanup on Windows
- Objective: On Windows, a dispatch timeout that fires while acpx is still starting leaves no surviving processes and records a known cleanup result
- Depends on: None
- Brief: [brief-r1.md](jobs/J026/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- A timeout during acpx startup in an in-process dispatch ends the whole process tree and records `cleanup` as done or failed, never `unknown`; focused test with a slow-starting stub; the operator verifies it on native Windows (I0103 J008 A001).

### Evidence

- Already met by I0104 J017 (a5a46b9c RED, 78c8b19e fix). Draft pull request #80 CI run 50479269327 at aef7f8d3939857ce80d38c29d44412a40635a695 passed on windows-latest, including the step "Verify the acpx dispatch launcher with a stand-in ACP agent" (`node tests/isswf-dispatch.mjs .`), which checks that a timeout during acpx startup leaves `cleanup: confirmed` and no process. The native Windows check stays optional (operator 2026-12-19).

## J027

- Status: completed
- Size: S, diff check before integration
- Objective: A writer's diff that touches the checks that judge it, or weakens tests, is flagged and needs independent review or operator approval before integration
- Depends on: None
- Brief: [brief-r1.md](jobs/J027/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- From the diff's paths and content only, a check flags changes to `.github/workflows/`, `tooling/quality/`, check and guard tools under `tools/` and the hooks that run them, and weakened tests (added skips, removed assertions, deleted test files); `isswf-integrate` refuses a flagged job without an independent review that names the flag or the operator's approval; J015 can reuse it as a risk floor; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review V004 passed, job-tier stamp on the merge commit

## J028

- Status: completed
- Size: S, one guard predicate, its test and two guide pages per language
- Objective: The records push guard treats the proposals page and its Spanish mirror as work records
- Depends on: None
- Brief: [brief-r1.md](jobs/J028/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- See the brief: the two proposals pages pass as regular files with the grant; other docs pages, look-alikes and symlinks keep the pull request path; refusal text and en/es guides updated.

### Evidence

- 2026-12-18: reviews V001 (pass, S1-S3 and P1 fixed), V002 (pass) and V003 (pass) cover 9b83ca1e..f249e274; job-tier stamp passed; delivered through the pull request from `chore/workflow-review-records`.

## J029

- Status: completed
- Size: S, guard change
- Objective: A review record with an unfilled verdict blocks only commits that touch that job, not every plan commit
- Depends on: None
- Brief: [brief-r1.md](jobs/J029/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The plan commit guard refuses a commit with an unfilled V record only when the commit stages that job's records or the plan's status line for that job; other plan and record commits go through; the refusal names the unfilled record; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the head

## J030

- Status: completed
- Size: S, gate change
- Objective: The integration gate counts reviews recorded on the pushed branch itself, so a records branch that carries its own reviews can be pushed before merge
- Depends on: None
- Brief: [brief-r1.md](jobs/J030/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- On a push, coverage accepts V records present in the pushed commits as well as on origin/main, with the same checks on their content; a V record only on the branch still cannot cover a commit outside its job's range; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review V001 passed, job-tier stamp on the code commit

## J031

- Status: completed
- Size: S, evidence binding change (security-focused review)
- Objective: Review dispatch works in a repository whose local Git config sets `core.hooksPath` (issue #78)
- Depends on: None
- Brief: [brief-r1.md](jobs/J031/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `assertSupportedRepository` in `tools/git-evidence.mjs` no longer refuses `core.hookspath`, because the bound Git calls are read-only and run no hooks; every other refused key stays refused; tests show the binding accepts `core.hooksPath` and still refuses `core.fsmonitor`; en/es docs note it; an independent review assesses the trust boundary.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J032

- Status: completed
- Size: S, input validation
- Objective: `isswf-integrate` refuses with a named code, not a crash, when the project's identity allowlist has another schema (issue #79)
- Depends on: None
- Brief: [brief-r1.md](jobs/J032/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `loadAllowlist` checks that `emails`, `committerOnlyEmails` and `logins` are arrays of strings; `isswf-integrate` refuses a foreign schema with `identity-allowlist-unreadable` naming the missing or invalid key; a foreign schema is never treated as absent; tests cover a foreign and a valid file; en/es docs name the code.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J033

- Status: completed
- Size: M, contract change with migration
- Objective: isSWF reads its identity allowlist from an isSWF-owned location, so a project's own `.github/allowed-identities.json` never collides with it (issue #79)
- Depends on: J032
- Brief: [brief-r1.md](jobs/J033/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The integration identity check reads the allowlist only from the chosen isSWF-owned location; this repository's own guard and CI keep working; existing projects get a documented migration and a clear refusal until they move; en/es docs; focused tests.

### Evidence

- Merged into initiative/I0108, review V001 passed, job-tier stamp on the code commit

## J034

- Status: completed
- Size: S, templates and checker messages
- Objective: Every rule the record checker and `isswf-review-prepare` enforce on attempt and review records is stated in the record templates, so workers and reviewers write records that pass on the first try
- Depends on: J037
- Brief: [brief-r1.md](jobs/J034/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A test lists the rules (`check-without-commit`, `recorded-checks-other-code` and its "at <sha>" form, `review-round-without-correction`, `memory-line-missing`, `run-id-unknown`, `template-field-missing`, the report heading on its own line) and fails when a template does not state one; the templates' guidance says each rule in one line; each refusal message names the template line to follow; en/es docs.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J035

- Status: completed
- Size: S, dispatch selection fix
- Objective: A per-call model and effort choice (the `Override:` line or a `--selection` file) reaches both the launch and the review record, so the override the guard demands is the one the call carries and the record states the model that ran
- Depends on: None
- Brief: [brief-r1.md](jobs/J035/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf dispatch` with a task holding one valid `Override:` line launches acpx with that model and effort on Claude and Pi, and records them in `run.json`; without the line it keeps the selection entry; a malformed or repeated line keeps its refusal; `isswf-review-prepare prepare` accepts `--selection <absolute file>` (or reads the task's Override line) so the review record states the model and effort the reviewer actually runs with, and the printed `dispatch` command carries the same choice; tests cover both hosts' argv; en/es docs match. Found 2026-12-18: an Override task was refused `refused-selection` because the call still carried the selection's `sonnet`; the trial used `--selection` instead.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J036

- Status: completed
- Size: M, derived job state across status, snapshot, pane and director
- Objective: A job whose latest review passes and covers its branch head, and is not yet merged, shows as ready to integrate (derived from records, like `in-review`), in its own color, instead of looking like work in progress
- Depends on: None
- Brief: [brief-r1.md](jobs/J036/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `deriveJobState` reports a new derived state (for example `ready`) for an `in-progress` job with a passing review that covers its head and no merge into the initiative branch; no plan status is written by hand for it; `isswf-status`, the initiatives pane (its own color, es/en labels, and collapsed to one line by default like other settled jobs) and the director count it apart from in-progress work and name what it waits for (merge, operator approval); GLOSSARY en/es gains the term; focused tests.

### Evidence

- V002 pass on 28ae3a31 (delta from 289ec958), V001 B1/S1 fixed by A002, job-tier stamp on head; pane work, operator tries the pane

## J037

- Status: completed
- Size: S, record check
- Objective: Trailing whitespace in an initiative record and a `git diff --check` reported clean without the candidate range are caught when the record is written, not by the reviewer
- Depends on: None
- Brief: [brief-r1.md](jobs/J037/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The attempt template no longer leaves a label line ending in a space when its nested lines are filled; the record checker used by attempt and review records (and the plan commit guard for staged records) refuses a record line with trailing whitespace, naming file and line; an attempt record's `git diff --check` line must name the base range it ran over (`git diff --check <base> <candidate>` or equivalent), otherwise it is refused as unbound; focused tests cover both refusals and an accepted record; en/es docs match. Found 2026-12-18: J009 V002 F6, J023 V001 F1 and J032 V001 F1 failed on this alone.

### Evidence

- Merged into initiative/I0108, review passed, job-tier stamp on the code commit

## J038

- Status: completed
- Size: S, test fix
- Objective: `tests/isswf-review-prepare.mjs` no longer fails intermittently with `handoff-exists`
- Depends on: J034
- Brief: [brief-r1.md](jobs/J038/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The cause of the intermittent `handoff-exists` failure (seen in J018, J034 and J035 runs, near the relaunch block that reuses one `--out` directory) is shown by a reproduction, and the test or the handoff write is fixed so that a repeated preparation does not collide; the fix keeps the refusal of a genuinely different handoff in an existing directory; the focused test passes in a loop of at least 20 runs, including under parallel load; en/es docs change only if behavior changes. Earlier fix f827c43e (I0104 J007 branch) is not on main: say whether it applies.

### Evidence

- V001 pass (Standards pass, Spec pass); job-tier stamp 1fa9bed6; S1 known-limit, I1 not-material

## J039

- Status: completed
- Size: S, record check
- Objective: The `recorded-checks-other-code` rule reads a commit after "at" only in a reported check entry, and the attempt template and refusal say so
- Depends on: J034
- Brief: [brief-r1.md](jobs/J039/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- An "at <40-hex>" outside the reported check entries (authorization, decisions, changed-path notes) no longer triggers `recorded-checks-other-code` or `check-without-commit`; a check entry that names other code still does; the entry separator rule (entries split on "; ") is stated in the template, or entries may contain a semicolon without being split; the refusal names the entry it read; focused tests show each case; en/es docs match. Found 2026-12-18: J018, J027, J034 and J037 attempt records needed coordinator rewording for this alone.

### Evidence

- Merged into initiative/I0108, review V002 accepted, job-tier stamp on the head

## J040

- Status: completed
- Size: S, verification and record check
- Objective: A job-tier run that passes without writing its stamp can no longer be reported as a pass
- Depends on: None
- Brief: [brief-r1.md](jobs/J040/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-verify --tier job` states in its JSON whether the stamp was written or withheld and why, and a whole job-tier run whose checks pass but whose stamp is withheld exits non-zero with a named code; the attempt record check refuses an `isswf-verify` job-tier entry that reports a pass at a commit with no stamp in the store (code that differs only in work records counts, as for the integration gate), naming the entry; the worker profile or attempt template says the tier runs on a clean, committed tree; focused tests; en/es docs. Found 2026-12-18: J018, J032, J029, J003, J020 and J027 passed review unstamped.

### Evidence

- V002 pass (delta round 2 after V001 fail; F1-F3 fixed, F4-F5 not-material); job-tier stamp bf15949f, later commits records only; worker.md change approved by the operator (a619039b)

## J041

- Status: completed
- Size: S, identity check correction (security-focused review)
- Objective: A legacy identity allowlist that does not parse refuses integration instead of disabling the identity check
- Depends on: J033
- Brief: [brief-r2.md](jobs/J041/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When the state directory has no allowlist and `.github/allowed-identities.json` exists but is not valid JSON, `isswf-integrate` refuses with `identity-allowlist-unreadable` as before J033; only valid JSON of a foreign schema counts as the project's own file; a test covers the broken legacy file, the foreign-schema file and the migrated file; en/es docs state the rule. Source: J033 V001 F1.

### Evidence

- V001 pass (security-focused; F1 F2 not-material); job-tier stamp 80600f72, later commits records only; integration approved by the operator (c803f8be)

## J042

- Status: completed
- Size: S, review preparation
- Objective: A review handoff replays the checks that need the host-test dependencies, instead of reporting them as infrastructure failures
- Depends on: None
- Brief: [brief-r1.md](jobs/J042/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When the candidate needs `tooling/host-tests` dependencies (acpx) and the review worktree lacks them, `isswf-review-prepare` makes them available there without a network install (from the primary checkout's installed copy when its lockfile matches the candidate's) and without leaving the worktree dirty, or refuses with a named code that says what to install; a check that still fails for infrastructure is named in the handoff as not observed; Linux and Windows paths; focused tests; en/es docs. Found 2026-12-18: J009 and J011 needed extra review rounds because `tests/isswf-dispatch.mjs` never ran in their review worktrees.

### Evidence

- V002 pass (delta round 2 after V001 fail; F1-F3 fixed, F4 not-material); job-tier stamp ca9c2e81, later commits records only

## J043

- Status: completed
- Size: S, record check
- Objective: An attempt record whose brief selects isswf-tdd and whose red/green pairs field is empty is refused when written, instead of leaving the reviewer with nothing to replay
- Depends on: None
- Brief: [brief-r1.md](jobs/J043/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The record checker refuses a new worker attempt record whose brief selects isswf-tdd and whose `Required red/green commit pairs` field holds no pair line, unless the field states a reason (for example coverage-only tests or no behavior change); the refusal names the file, field and brief; records predating the rule are not refused; focused tests cover the refusal, the stated-reason acceptance and a brief without TDD; en/es docs match. Found 2026-12-19 during I0108.

### Evidence

- V002 pass on 48a65be5 (delta from 63f574b5), V001 B1/S1/S2/I1 fixed by A002, job-tier stamp at f2fe3f59, later commits records only

## J044

- Status: completed
- Size: S, worktree preparation
- Objective: Preparing a job worktree from a base that is behind the initiative branch tip is refused, so a job never starts from a stale base
- Depends on: None
- Brief: [brief-r1.md](jobs/J044/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tools/isswf-worktree.mjs prepare` for an initiative job refuses a `--base` that is not the current tip of the initiative branch on the remote (or the local ref when no remote exists), with a named code that gives both SHAs, unless an explicit flag states why an older base is wanted; a base equal to the tip is accepted; no network access beyond the fetch the operator's setup already allows; Linux and Windows paths; focused tests; en/es docs. Found 2026-12-19 during I0108: a job base taken from a stale local ref needed a rebase.

### Evidence

- V002 pass (delta 34bb81be..3ce68119), merge risk low; A002 job-tier verify exit 0

## J045

- Status: completed
- Size: S, record and review tooling
- Objective: The record check, review recording and review preparation handle the edge cases and cosmetics their reviews left open
- Depends on: None
- Brief: [brief-r1.md](jobs/J045/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- J039 F1: `splitEntries` in `tools/isswf-record-check-core.mjs` falls back to the plain `;\s+` split when a line ends with an open parenthesis or backtick, so each check entry still needs its own commit; J015 F2 and J025 F2: a CRLF reviewer report or record is read like an LF one when the review is recorded (headings, `- Impact:`, aggregate line); J025 F1: a report blockquote with text before the heading or an unclosed quote ending in the heading is read or refused with a named code, never misread; J038 S1: a repeated review preparation of the same candidate into the same output directory with replayed pairs does not collide on timing data; J015 F3: the `riskFloors` JSDoc comma; J043 I2: the docs span without its trailing space in en/es operations.md; focused tests; Linux and Windows paths. Found during I0108 reviews, fixed on operator request 2026-12-19.

### Evidence

- V001 pass, merge risk low; A001 job-tier verify exit 0 at 8e80b4e0, later commit records only

## J046

- Status: completed
- Size: S, worktree, guards and tests
- Objective: Worktree preparation, the merge-risk gate, the handoff and the guard tests handle the edge cases and cosmetics their reviews left open
- Depends on: J045
- Brief: [brief-r5.md](jobs/J046/brief-r5.md)
- Blocker: None.
- Next step: None.

### Acceptance

- J044 S4: the `base-not-initiative-tip` refusal names the divergence when the local initiative ref has diverged, and J044 S3: the test comment says the descendant ref wins; J016 S1: a line that looks like the merge-risk gate line but does not match its label exactly (case, indentation, bullet, missing colon) is refused as `merge-risk-gate-invalid` instead of read as observe; J011 S5: the handoff resolves Codegraph with a working directory outside the project, so a relative PATH entry cannot start a binary from the checkout; J006 S1: the dispatch-guard test that a non-worker role skips keep-whole uses a role call that reaches that check and asserts allow; J002 F1: the plan-commit-guard test comment states the staged plan; J041 F1: the `loadAllowlist` JSDoc names `ALLOWLIST_LEGACY_UNREADABLE`; J045 V001 S1: `hideDirectory` in `tools/review-checks.mjs` also hides the `realpath` forms of the scratch directory, so a repeated review preparation with a replayed RED does not collide on Windows or macOS; `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs` and `tests/isswf-worktree.mjs` run in the Windows job of `.github/workflows/quality.yml` and pass there; focused tests; Linux and Windows paths. Found during I0108 reviews, fixed on operator request 2026-12-19.

### Evidence

- V001 pass, merge risk medium (gate-line recognition, workflow); A001 job-tier verify exit 0 at 5fa7d2d9, later commit records only; merge-risk gate change approved by the operator 2026-12-19
- V002 pass, merge risk low; A002 job-tier verify exit 0 at 8c17200e, later commit record only
- V003 pass, merge risk low; A003 job-tier verify exit 0 at 02fad88b, later commit record only
- V004 pass, merge risk low; A004 job-tier verify exit 0 at e6da7dbc, later commits records only
- V005 pass, merge risk low; A005 job-tier verify exit 0 at 707fe159, later commit record only
