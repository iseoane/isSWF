# I0104: Retrospective I0103 proposals P1-P11

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-17: Operator: "Acotar el objetivo (Recomendado)". J014 narrows to stating the available tools in the read-only launch prompt and keeping deny-all; the pinned acpx and Claude adapter cannot remove tools from the model's list (A001). Brief r3.
- 2026-12-17: J005 A/B result. Arm A (Sonnet medium): 6.4 min, $0.71, 13.7k output tokens, V001 pass with one record-wording suggestion. Arm B (Sonnet high): 7.5 min, $0.72, 18.7k output tokens, V002 pass with one docs/code wording suggestion and edits outside the brief's Included list. Arm A integrates; branch i0104-j005b is not integrated. Workers stay on Sonnet medium.
- 2026-12-17: Operator: "Ok haz la prueba". J005 runs as an A/B worker trial: Sonnet medium (A001, branch i0104-j005) against Sonnet high (A002, branch i0104-j005b), same brief r2 and base; both reviewed by Opus low; compare time, cost, findings and rounds; only the better arm integrates.
- 2026-12-15: prepared from `.factory/retrospectives/2026-12-15-i0103-partial.md` P1-P6, all accepted by the operator ("Todas"); operator "Adelante con lo que puedas". Not started: starts after I0103 closes, because J001-J003 and J005-J006 touch `isswf dispatch` and `isswf-review-prepare`, which I0103 J008 may still change. Briefs r1 prepared 2026-12-15 (operator "Prepara ya") on base 2159ed1a; r2 if I0103 changes their paths.

- 2026-12-15: Operator: methodology resources (design/verification principles, E2E) were missed in J009 briefs; "que no vuelva a ocurrir… que los consideres". Added J007: brief commit check requires every trigger-table resource to be marked selected or not selected with a reason. Applied by hand meanwhile (I0103 J008 r2, I0104 briefs).

- 2026-12-15: The I0058 unread-methodology check (tools/isswf-record-check.mjs) stopped firing because dispatched attempt records carry no `Run:` line (I0103 1/36) and the error is swallowed. Operator approved widening J007 ("Si actualiza"): dispatch provides the Run identity, a missing transcript is reported visibly, a stub-acpx test proves the note fires. J007 size S→M.

- 2026-12-16: I0103 closed (main 0b1e69ff, close 78c5b695). Operator accepted P7-P11 of `.factory/retrospectives/2026-12-16-i0103.md` ("si"): J008 to J012 added, prepared and not started. J012 is the only job that matters on Windows alone; J008 also needs Windows times for its rows.
- 2026-12-16: the J001 to J007 briefs name the base 2159ed1a. I0103 J008 changed `tools/isswf-dispatch-core.mjs` and other included paths afterwards, so each brief is checked against main and revised (r2) before its dispatch. J001 r2 also covers shortened template labels and a preface on the heading line (`.factory/retrospectives/2026-12-16-i0103.md` F10).

- 2026-12-16: Operator ("sí, añádelo a I0104"): J013 added, so retrospectives count as records. Prepared and not started. It relaxes a gate, so it needs an independent review.
- 2026-12-16: Asked about the four I0103 plan proposals that were still open. Operator: "timeout OK": the dispatch timeout during acpx startup on Windows (I0103 J008 A001, unresolved item b) is accepted as work for I0104; its job and brief are still to be prepared. The operator asked for the justification of the other three before deciding: removing Bash from the Claude read-only launches, the `.agents/` Read rule for the Claude researcher and planner, and the initiative-tier stamp when a test is retired.
- 2026-12-16: Asked whether to accept the other three proposals and prepare their jobs with the timeout one, without starting them. Operator: "ok". J014 (tools of the Claude read-only launches), J015 (`.agents/` Read for the Claude researcher and planner), J016 (initiative-tier stamp with a retired test) and J017 (timeout during acpx startup) added, prepared and not started. J016 and J017 are low priority. J014 and J015 change the read-only boundary, so they need an independent review.
- 2026-12-16: Asked whether to start I0104 in the proposed order, with J008 third. Operator: "ok". This starts every job of I0104. Order (value for effort, Windows jobs last): J010, J011, J008, J013, J002, J006, J005, J001, J009, J014, J015, J007, J004, J003, J016, J017, J012.
- 2026-12-16: Asked which worker to use, because this Windows machine has no `nan` provider in Pi. Operator: Claude Sonnet medium. The reviewer is Pi `openai-codex/gpt-6.2-sol` high. This applies to every I0104 job dispatched from this machine and replaces the worker line of the r1 briefs.
- 2026-12-16: Operator: "effort low por favor", right after asking whether the reviewer is OpenAI. Applied to the reviewer: Pi `openai-codex/gpt-6.2-sol` at `low` for every I0104 review, through an `Override:` line in each dispatch. This replaces the `high` of the briefs. The worker stays at `medium`.
- 2026-12-16: Operator: one pull request per initiative. PR #69 (reviewer effort to low) was opened by mistake and closed; its commit 67d46437 is on `initiative/I0104` and still needs review coverage. The rule was already in `integration.md`, which the coordinator had read; the integration gate does not check it.
- 2026-12-16: Found while dispatching the J010 review, for J002 r2: `isswf dispatch` always sends the effort of `dispatch-selection.json`, so the documented `Override:` line is refused (`refused-selection`); it also reads the plan and the brief from the checkout, so a job worktree older than main is refused (`refused-plan`, `refused-brief`). Every brief needs a bare SHA on its target base line, because `isswf-review-prepare` refuses a note there; the r1 briefs are fixed at their r2.
- 2026-12-16: Asked whether to add J018, a guard for the single pull request. The operator noted that some work is legitimately outside an initiative, so the guard asks for a stated reason instead of forbidding. Operator: "Si pero lo quiero ya! Para asegurarnos que no la liamos más (recuerda que las guards afectan si el repo usa isswf)". J018 starts now, in parallel with J010, before J011.
- 2026-12-16: Operator: "Cuando acabes estos 2 jobs para que me voy a cambiar a wsl porwue si no va muy lento...". The Windows session stops after J010 and J018 are integrated into `initiative/I0104`; it does not start J011. Work continues from WSL in a new session, with J011 next. The worker and reviewer models there need a new check, because the Claude Sonnet worker was chosen for the Windows machine.
- 2026-12-16: Handoff to WSL before J010 and J018 were integrated; this replaces the stop point of the previous entry. The Windows session ran out of memory and Claude Code stopped the J010 stamp run and the J018 worker. The operator accepted to finish both in WSL. The two branches have no stamp, so they were not pushed; they travel in the bundle `C:\0-BackupVF\WorkSpace\isSWF-handoff-i0104\i0104-j010-j018.bundle`. In the WSL clone, after `git fetch origin`: `git fetch /mnt/c/0-BackupVF/WorkSpace/isSWF-handoff-i0104/i0104-j010-j018.bundle i0104-j010:i0104-j010 i0104-j018:i0104-j018`. Order: stamp and integrate J010, then J018 A002, its review, stamp and integration, then J011. Commit 67d46437 on `initiative/I0104` (reviewer effort low) still needs review coverage before the single pull request.
- 2026-12-16: The work continued on a native Linux machine, not WSL; the branches were already on `origin`, so the bundle was not needed. J010 was stamped and integrated there.
- 2026-12-16: J018 V003 failed on F2 and F4 after the correction budget was spent. Operator: "1 a, 2 worker nan/glm5.3-flash medium, revisor gpt sol 6.2 medium". One extra correction (A006) and a fourth review round were authorized; from J011 on the Pi worker is `nan/glm5.3-flash` at medium and the Pi reviewer `openai-codex/gpt-6.2-sol` at medium, set in `dispatch-selection.json`.
- 2026-12-16: J018 V004 failed on a residual F4 case (a literal directory whose name holds a backslash is rewritten as a separator on Linux) and F9 (the effort settings committed on the job branch). Operator: "A". F4 is accepted as a known limit, F9 is not material because the operator authorized the settings, and J018 is integrated.
- 2026-12-16: J011 V003 was inconclusive at risk MEDIUM with no blocking findings (V001 and V002 rated HIGH). Asked whether to accept the shared coverage core (`tools/isswf-handoff-coverage-core.mjs`) in J011 scope and integrate. Operator: "A". J011 is integrated; F3 is a known limit.
- 2026-12-17: Operator: "ahora necesito que ataque el J008", on the Windows machine because the job needs Windows ("que es necesario sistema windows"). J008 starts here with the Windows worker choice of 2026-12-16 (Claude Sonnet medium) and the Pi reviewer `openai-codex/gpt-6.2-sol` at medium.
- 2026-12-17: Operator: "usa gpt-6.2-sol low". The J008 reviews run on Pi `openai-codex/gpt-6.2-sol` at low instead of medium. `isswf dispatch` takes the effort only from `dispatch-selection.json` (J002), so it is set as an uncommitted local change in the review checkout.
- 2026-12-17: Operator: "empieza a ser inasumible los tiempos de windows..". Asked whether to run the J008 job-tier stamp (about 36 minutes on this machine) and the integration on the Linux machine, as for J010, J011 and J018; Windows then gets its run from CI on the initiative pull request. Asked also whether to integrate with V003 inconclusive: risk MEDIUM, no blocking finding, F4 not-material, and its evidence gap closed by a run on the exact candidate. Both answers are pending.
- 2026-12-17: Operator: "1 ok, 2 ok". J008 is integrated with V003 inconclusive, and its job-tier stamp and integration run on the Linux machine. The branch has no stamp, so it is not pushed; it travels in `C:\0-BackupVF\WorkSpace\isSWF-handoff-i0104\i0104-j008.bundle`, head `33938462efb4ffc727c48d6610dd44beb3dc1f0a`. On Linux, from the primary checkout on an up-to-date `main`: `git fetch origin`; `git fetch <bundle> i0104-j008:i0104-j008`; `git worktree add <worktree root>/i0104-j008 i0104-j008`; in that worktree run `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund` and the same for `tooling/host-tests`; `node tools/isswf-verify.mjs --project <worktree> --tier job`; then, from the primary checkout, `node tools/isswf-integrate.mjs integrate --project <primary checkout> --initiative I0104 --job J008 --branch i0104-j008 --head 33938462efb4ffc727c48d6610dd44beb3dc1f0a --evidence "V003 inconclusive, risk MEDIUM, no blocking findings; operator ok; F4 not-material; job tier ok on Linux"`. The next job in the order is J013.
- 2026-12-17: Operator: "¿no puedes hacerlo tu con wsl?". The J008 stamp and integration ran in WSL on the Windows machine (152 s for the job tier) instead of the Linux machine. Job tiers and integrations started from this machine run in WSL from now on; native Windows runs are for evidence that needs Windows.
- 2026-12-17: Asked whether this session or the other agent takes J013, after explaining it. Operator: "ok dale!". J013 starts here with the Claude Sonnet medium worker and the Pi reviewer `openai-codex/gpt-6.2-sol` at low.
- 2026-12-17: Operator: "no puedes mientras trabaja avanzar con alguna de las XS?". J012 starts in parallel with J013, coordinator inline; it shares no code file with J013. J006, the other XS job, waits for J002.
- 2026-12-17: J012 V002 reviewed the commit after the V001 candidate, which adds only the V001 record, so the record check refused it as a re-run. Asked: add A002, written afterwards, to explain the relaunch and link V002, or repeat the review on the V001 candidate? Operator: "1 ok" (add A002).
- 2026-12-17: The host stopped the J013 worker for low memory after it had finished; its A001 was complete and uncommitted, and the coordinator committed it unchanged. Asked whether to start the J013 review. Operator: "2 si".
- 2026-12-17: J013 V001 failed with HIGH risk: the record rule ignored the Git entry type, the CI filter was wider than the rule, and `codeTip` could lose a trailing space. Asked: (A) reduce J013 to direct retrospective pushes and their CI filter, or (B) correct the full scope? Operator: "A". Brief r3 holds the reduced scope. The operator is asked again before its integration.
- 2026-12-17: Operator: the factory is much slower than before, with many repetitions "porque te equivocas con parametros o pasos que faltan", and the defined light review was skipped. Observed on J012 (25 lines of product change): three review rounds where `review.md` allowed an empirical close without a reviewer; one launch lost to two factory roots; a re-run on another candidate; checks run one commit before the candidate; a job tier repeated because `--base` gives no stamp; an integration refused because the records were not on `main`. Asked whether to prepare the close and review commands as the next job. Operator: "ok", as factory improvements, not as private memory. Added J019 (review mode), J020 (review launch) and J021 (job close). They go before the remaining jobs. Order: J013, J019, J021, J002, J020, then the order of 2026-12-16.
- 2026-12-17: J012 V003 was inconclusive at risk MEDIUM with no blocking finding. The coordinator closed its evidence gap with the Windows test at the candidate and integrated J012 under the I0104 start.
- 2026-12-17: Rule inventory, asked by the operator ("si empieza por el inventario"), from 771 recorded process deviations (176 since I0095; counts by keyword, approximate). Since I0095: review mode missing in the brief 81 (3 of 52 briefs name one), RED evidence incomplete 50, named checks not run for the reviewer 49, required references unread or late 13, record format 10 of 86 in total. Passing reviews fell from 60% (I0076 to I0094) to 20% (since I0095); the reviewer change to `gpt-6.2-sol` falls in the same dates, so the cause is not separated.
- 2026-12-17: Operator: "deberiamos intentar tener procesos NO semanticos para que se vea que flujo es el que aplica y cual no". Proposed: J019 becomes a computed flow selector of size M, J020 and J021 use it, J003 moves forward, and instructions it replaces are cut. Operator: "adelante! y si puedes parelelizar hazlo! y el revisor bajalo a low y debemos pedir que nos de todas los fallos reales, no de uno en uno", and then that this must be the reviewer's default and not a request of the coordinator. J019 and J003 run in parallel; they share no code file. This replaces the order of the previous entries: J013, J019 and J003, J002, J021, J020, then the rest.
- 2026-12-17: Operator on J013: "no necesitas mi visto bueno, si esta OK adelante!": integration is approved once its review passes. V003 then failed, so it was not integrated. Coordinator question, open: reduce J013 to the push guard (revert the CI filter; check only the retrospectives the base listing already shows, each with its own regular-file entry) and grant a fourth review round? Evidence: V003 F6 to F8 and F10 all come from the CI filter or from the forced submodule listing.
- 2026-12-17: Coordinator on J019: V001 failed with F1 to F10. Most come from reading facts out of prose and from computing the flow twice (command and guard). Brief r2 moves the facts to one strict JSON block and keeps one computation, called by `isswf dispatch`; integration of a `light` job stays in J021. First material revision.
- 2026-12-17: Operator on the J013 question ("ya habiamos dicho que si nop?"): yes. J013 is reduced to the push guard with brief r4, gets a fourth review round (V004), and is integrated without another question if it passes.
- 2026-12-17: The host stopped the J019 (A003) and J003 (A001) workers because the machine ran out of memory. Their partial work is kept in their worktrees; they are not started again without the operator.
- 2026-12-17: Operator, on the two questions after V004 ("1 si 2 ok"): (1) correct F12 to F14 of J013 and integrate it on the focused test, the negative controls and the job-tier stamp, without a fifth review; (2) start the stopped workers again one at a time, J003 first and J019 after it.
- 2026-12-17: Operator: "Cuando acabes estos 2 jobs para". After J003 and J019 close, the coordinator starts no other I0104 job until the operator says so.
- 2026-12-17: Operator: "Deja todo subido para continuar otro dia". Pause point. J003: V001 failed with F1 to F9 at candidate 7e9bb4ee37be; the branch `i0104-j003` is clean at 647681fb. J019: the A003 worker was still running under brief r2 on `i0104-j019`. The integration gate refused to push both job branches, because they hold unreviewed and unstamped commits; they exist only on the operator's Windows machine, and the records are on `main`.
- 2026-12-17: Coordinator proposal for J003, open for the resumption: keep the reviewer default, the defect-class field (V001 F6) and the low effort in J003, and move the RED/GREEN replay and the brief-named checks (F1 to F5, F8) to a job of their own. Most blocking findings come from that part, and on Windows it also makes each review preparation slower.
- 2026-12-17: Operator on the J003 split: "Dejalo ya dividido". J003 keeps the reviewer default, the defect-class field and the low effort (brief r3, S). New job J022 takes the RED/GREEN replay and the brief-named checks (brief r1, M), after J003; J001 now follows J022, because both edit the review preparation. The code on the branch is not split yet. The pause stays: nothing starts until the operator resumes.
- 2026-12-17: Operator: "cambia el worker a sonnet medium, y el revisor a opus low". Workers run on Claude Sonnet medium and reviewers on Claude Opus low (`--agent claude`); the Claude reviewer effort in `dispatch-selection.json` is now low.
- 2026-12-17: Operator: "continua con la iniciativa", the selection change goes with the first job pushed, and "paraleliza lo que puedas sin romper la maquina" (load stays low while agents wait on the API, so up to four runs at once). Order kept: J019 and J003, then J002, J021, J020. J003 A003 dispatched; its brief r3 was committed to the job branch, because the dispatch guard reads the brief in the job worktree.
- 2026-12-17: Question to the operator on J019: the job tier at 54ffa68f fails test-budgets (tests/isswf-flow.mjs 3667 spawns, budget 53), host-portability and coordinator-split (three coordinator sentences removed by A003); `isswf-flow` reads the brief from the job branch head, where the initiative-branch flow never puts it, so it reports J003 r3 as missing. Both correction cycles are spent. Options: (A) the coordinator restores the three sentences and sets the budget to the measured count inline, then V002 reviews with the brief-location defect named; (B) authorize a third correction cycle (A004) for all of it, then V002. Operator: "A".
- 2026-12-17: Coordinator used Codegraph on a linked worktree, which has no index. Proposed a guard instead of a remembered rule: refuse a Codegraph call whose `projectPath` is inside a linked worktree and name the primary checkout. Operator: "Ok", as job J023 of I0104, last in the order.
- 2026-12-17: Question to the operator on J019 V002 (fail, round 2 of 3, both correction cycles spent): N1, `isswf-flow` reads the brief and its checkpoint only from the job branch head, so a revision committed on the base is "missing" (code fix plus a base-only fixture); N2, the coordinator skill grew about 17 words over the base after the inline restore, against acceptance 8. Options: (A) authorize a third correction cycle A004 for N1 and N2, then V003 as the last round; (B) A004 for N1 only, and decision "A" supersedes acceptance 8 for N2. Operator: "A".
- 2026-12-17: Operator: "Hagamos 2 pruebas usa un sonnet high en una y fable medium en otro". Workers: J021 on Claude Fable 5.2 medium, J020 on Claude Sonnet high; reviewer stays Claude Opus low. Compare review rounds, correction cycles and run time. The selection file is set before each worker launch and each brief pins its model.
- 2026-12-17: Two coordinator wait loops on `pgrep -f` matched their own shell and ran for 1h41. Proposed J024: a factory wait command plus a Claude hook guard, last in the order after J023. Operator: "Ok".
- Operator 2026-12-18: retrospective accepted, record `.factory/retrospectives/2026-12-18-i0103-i0105.md` (the operator asked for it on 2026-12-18; recorded by I0108 J018).

## J001

- Status: completed
- Size: M
- Objective: Review records are filled from the dispatch result
- Depends on: J022
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A command writes the V record from a dispatch `out.json`: `Run:` line from the session id, timestamp from startedAt, round and prior reviews from the latest attempt's `Review round`, report from finalText; finding resolutions stay a required stub. The record commits on the first try for a normal review; tests without model calls.

### Evidence

- V001 pass (F1-F3 open suggestions); job tier exit 0 in 158 s

## J002

- Status: completed
- Size: S
- Objective: Dispatch reads the model selection from the primary checkout
- Depends on: None
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf dispatch` run from a job worktree uses the primary checkout's `dispatch-selection.json` (or an explicit `--selection`), so a model change on main applies without editing the worktree; tests for both paths and Windows path forms.

### Evidence

- Merged into initiative/I0104, V001 passed, job-tier stamp on the code commit

## J003

- Status: completed
- Size: S
- Objective: The reviewer reports every real defect in one round by default
- Depends on: None
- Brief: [brief-r3.md](jobs/J003/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The reviewer reports every real defect in one round by default, and the record check refuses a failed review without the list of defect classes swept; the reviewer effort is `low`.

### Evidence

- Merged into initiative/I0104, V003 passed, job-tier stamp on the code commit

## J004

- Status: completed
- Size: S
- Objective: Coordinator sizing rule for dispatch and host-boundary jobs
- Depends on: None
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator's sizing guidance says a job changing dispatch or guards together with a host boundary is at least M with three correction cycles; en/es guides; check-docs passes.

### Evidence

- V002 pass (Opus low, delta); job tier exit 0 in 271 s

## J005

- Status: completed
- Size: S
- Objective: A dispatch that ends on a refused tool reports its own status
- Depends on: None
- Brief: [brief-r2.md](jobs/J005/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When acpx exits 5 with a non-empty final text, `isswf dispatch` reports a distinct status (for example `finished-with-refusal`) instead of `failed`, keeping the exit code visible; tests.

### Evidence

- A/B arm A; V001 pass; job tier exit 0

## J006

- Status: completed
- Size: XS
- Objective: Worker timeout follows the brief size
- Depends on: J002
- Brief: [brief-r2.md](jobs/J006/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The default worker timeout is 60 minutes for M and larger briefs (30 for S and XS), overridable with `--timeout-ms`; tests.

### Evidence

- V001 pass (Opus low); job tier exit 0 in 218 s; S1/S2 optional left open

## J007

- Status: completed
- Size: M
- Objective: Every brief considers every methodology resource, checked at commit; the unread-methodology check fires again for dispatched runs
- Depends on: None
- Brief: [brief-r2.md](jobs/J007/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The job-brief template's `Methodology considered` lists every resource of the coordinator skill's optional methodology triggers table, each `selected` or `not selected: <reason>`; a commit that adds or changes a brief is refused when a resource is missing or has no reason, naming it; the resource list is read from the skill's table (single source); tests; en/es guides.

### Evidence

- V003 pass on the merge resolution; job tier exit 0 in 165 s

## J008

- Status: completed
- Size: M
- Objective: Every CI test has a local check row or a written exemption
- Depends on: None
- Brief: [brief-r2.md](jobs/J008/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each test that `.github/workflows/quality.yml` runs is run by a row of `.factory/verification.json` with its platforms, or is listed as exempt with a reason (including the tests only `check-quality` runs, which Windows does not get); a test fails when a workflow test has neither; the ten tests of finding F1 are resolved; `windows-identity-failure` names the platforms it applies to.

### Evidence

- V003 inconclusive, risk MEDIUM, no blocking findings; operator ok; F4 not-material; job tier ok on Linux (WSL) 33938462, 152 s

## J009

- Status: completed
- Size: M
- Objective: Shell guards check a commit whose directory is a variable
- Depends on: None
- Brief: [brief-r2.md](jobs/J009/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The guards resolve a literal assignment made earlier in the same command (`R=C:/x; cd $R && git commit`), so the plan, record and branch guards check that commit; a `git commit` whose directory stays unresolved is refused when the session checkout has staged initiative records, naming the literal-path form; other commands keep their current behavior; negative tests cover quoted, reassigned and computed values.

### Evidence

- V003 pass (Opus low, delta); worker Claude trailers stripped from A003 commits (identical trees, V003 override); job tier exit 0 in 162 s; F5 suggestion left open

## J010

- Status: completed
- Size: S
- Objective: Closing the last job writes its evidence under that job
- Depends on: None
- Brief: [brief-r3.md](jobs/J010/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- In the plan editor and the plan parser, a job section ends at the next level-2 heading, whatever it is; closing the last job of a plan followed by `## Proposals` puts the evidence under the job; text under another section never counts as job evidence; every existing plan in the repository still parses, or the ones that do not are listed and fixed.

### Evidence

- V002 fail F2 not-material (coordinator); job tier ok on Linux 11e62115

## J011

- Status: completed
- Size: M
- Objective: The stamp gate accepts code that is already stamped
- Depends on: None
- Brief: [brief-r2.md](jobs/J011/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A commit whose files outside the initiatives directory are identical to those of a stamped commit needs no new stamp; any other difference, including a file mode or a deletion, still needs one; `isswf-integrate` and the push gate use the same lookup; negative tests cover each difference.

### Evidence

- V003 inconclusive, risk MEDIUM, no blocking findings; operator A; F3 known-limit; job tier ok on Linux 666b3869; Claude hook suite 88 pass

## J012

- Status: completed
- Size: XS
- Objective: Windows local checks see the variable as PowerShell spells it
- Depends on: None
- Brief: [brief-r2.md](jobs/J012/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- On Windows, `isswf-verify` starts its checks with the variable spelled `Path` and no second spelling; other platforms are unchanged; a test covers it.

### Evidence

- V003 inconclusive with no blocking finding, gap closed by the Windows test at the candidate; job tier in WSL exit 0 in 153 s

## J013

- Status: completed
- Size: S
- Objective: Retrospectives count as records
- Depends on: J011
- Brief: [brief-r4.md](jobs/J013/brief-r4.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A push to the base that changes only `<state>/initiatives/` and regular-file `<state>/retrospectives/*.md` is allowed by the records push guard under the existing records-only grant; such a push starts the normal CI run; any other path, file type, `..` segment or rename keeps the current behavior. The stamp gate, the CI filters and the pull request classifier stay unchanged (operator scope choice "A", 2026-12-17). The retrospective procedure and the en/es guides say so; negative tests cover each refusal.

### Evidence

- V004 failed with F12 to F14, corrected in A005 and A006 and integrated without a fifth review by the operator decision of 2026-12-17; sixteen negative controls; job tier in WSL exit 0 in 155 s

## J014

- Status: completed
- Size: M
- Objective: Claude read-only launches expose only the tools of their profile
- Depends on: None
- Brief: [brief-r3.md](jobs/J014/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A Claude reviewer, researcher or planner launched by `isswf dispatch` is told in its launch prompt which tools it has and that every other tool, including Bash, PowerShell, Agent and the edit tools, is denied; deny-all and the permission policy stay; worker and Pi launches are unchanged.

### Evidence

- V002 inconclusive accepted by operator; live probes in AC2; job tier exit 0 in 219 s

## J015

- Status: completed
- Size: S
- Objective: Claude researcher and planner can read the factory methodology
- Depends on: J014
- Brief: [brief-r2.md](jobs/J015/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A Claude researcher or planner whose checkout is outside the factory root can Read the factory root's `.agents/` directory, through the same single rule the reviewer has, and nothing else outside its checkout; worker and Pi launches are unchanged.

### Evidence

- V002 pass on merge 0308fc9d; job tier exit 0; live probes researcher-claude 6/6, planner-claude 5/6 (no outside-read attempt); operator approved the .agents Read boundary 2026-12-18

## J016

- Status: completed
- Size: S
- Objective: The initiative tier accepts a retired test
- Depends on: None
- Brief: [brief-r2.md](jobs/J016/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-verify --tier initiative` treats a base-approved check whose test file the candidate removed as the job tier does: `not run`, naming the file, when the candidate's manifest no longer lists the row, so the run can write its stamp; a row the candidate still lists fails, naming the file and the row; a `--record` run never counts such a check as passed.

### Evidence

- Merged into initiative/I0104, V001 passed, job-tier stamp on the code commit

## J017

- Status: completed
- Size: S
- Objective: A timeout during acpx startup leaves no process on Windows
- Depends on: None
- Brief: [brief-r2.md](jobs/J017/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- On Windows, a dispatch timeout that fires while acpx is still starting stops every process of the run, or reports `cleanup: unknown` when it cannot confirm that; it never reports `confirmed` with a survivor, stops no process outside the run, and the wait stays bounded; the other platforms are unchanged.

### Evidence

- V003 pass at 371a12d4; V005 pass (main merge) and V006 pass (Windows host-test stub fix); merged into initiative/I0104; identity-only rewrite of the branch under an operator override in V006; PR #73 merged at 612fcabd on green CI (run 50235388544, Windows "Package and host discovery" passed); close verification at the base head in close-verification.json.

## J018

- Status: completed
- Size: M
- Objective: A pull request outside the open initiative must say why
- Depends on: None
- Brief: [brief-r1.md](jobs/J018/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- While an initiative is open, `gh pr create` from a branch that is not an `initiative/<ID>` branch is refused, unless the pull request text has a line `Outside initiative: <reason>`; the message names the open initiative and both ways forward. A repository that does not use isSWF is never affected, and the project's `Integration gate` mode decides between nothing (`off`), a note (`observe`) and a refusal (`enforce`).

### Evidence

- V004 fail: F4 known-limit, F9 not-material (operator A); 67d46437 excused by the operator; job tier ok on Linux a17e9187

## J019

- Status: completed
- Size: M
- Objective: One command says which flow applies to a job and what its next step is
- Depends on: None
- Brief: [brief-r2.md](jobs/J019/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-flow` derives from the plan, the brief, the changed paths and the records whether a job is `light` or `full`, the current step, everything that step misses and the exact next command; it calls no model and writes nothing.
- Sensitive paths, unknown facts and missing acceptance coverage always give `full`; the coordinator can tighten the flow, never lighten it.
- A reviewer dispatch for a `light` job is refused before any model call, and the coordinator instructions end shorter than before.

### Evidence

- Merged into initiative/I0104, V003 passed, job-tier stamp on the code commit

## J020

- Status: completed
- Size: M
- Objective: Review preparation writes the whole launch, so no parameter is typed by hand
- Depends on: J002
- Brief: [brief-r1.md](jobs/J020/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-review-prepare writes the complete task file (one trusted factory root, envelope, round, prior reviews, report rules) and prints the exact dispatch command; dispatch refuses a task that names another factory root, before any model call.
- Preparation refuses, before any model call, a round the record check would refuse afterwards (for example a re-run on another candidate), and focused checks whose recorded commit has other code than the candidate.

### Evidence

- V002 pass (delta); job tier exit 0

## J021

- Status: completed
- Size: M
- Objective: One command closes a reviewed job and reports every missing step at once
- Depends on: J019
- Brief: [brief-r1.md](jobs/J021/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A `light` job integrates without a review record when its attempt holds the criterion-to-test map, a negative control and the job-tier stamp; a `full` job still needs its review.
- The close preflight lists together all missing steps (records on the base, stamp, review coverage, push access) before it runs any check or changes anything; records missing on the base are published by the command under the records-only grant.
- It runs the job tier with the base that can be stamped, then integrates and closes; isswf-verify refuses at the start, not after the checks, a --base that cannot give a stamp when one is wanted. On Windows it can run in a configured WSL clone.

### Evidence

- V002 pass at fc496932; job tier exit 0

## J022

- Status: completed
- Size: M
- Objective: Review preparation runs the checks the brief names and replays the recorded RED and GREEN
- Depends on: J003
- Brief: [brief-r2.md](jobs/J022/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Review preparation gives the reviewer a result or a reason for every check the brief names, and replays the recorded RED and GREEN at their commits; only commands the brief lists run.
- A RED counts as reproduced only by its assertion failure; infrastructure failures, unreadable pairs and skipped runs are reported, never hidden.
- The added time is bounded and visible, and can be skipped on Windows with the skip shown to the reviewer.

### Evidence

- V001 pass (Opus low); job tier exit 0 in 209 s; F1 suggestion left open

## J023

- Status: completed
- Size: S
- Objective: A Codegraph call on a linked worktree is refused with the primary checkout to use
- Depends on: None
- Brief: [brief-r1.md](jobs/J023/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- On Claude and Pi, a `codegraph_explore` call whose `projectPath` lies inside a linked Git worktree (its `.git` is a file) is refused before it runs, naming the primary checkout; an omitted `projectPath` or the primary checkout passes unchanged. Linux and Windows path forms are covered by tests without model calls; en/es guides state it.

### Evidence

- V001 pass; job tier exit 0 in 165 s

## J024

- Status: completed
- Size: S
- Objective: The coordinator waits for dispatches and tiers with a factory command instead of ad hoc process loops
- Depends on: None
- Brief: [brief-r1.md](jobs/J024/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A factory command waits until every named dispatch record directory holds its `result.json`, or a tier run writes its result, within a timeout. It exits non-zero on timeout and reports each run's status, without matching process names. Tests cover Linux and Windows without model calls.
- On Claude, the plugin hook refuses a Bash command that loops on `pgrep -f`, naming the wait command. Pi's host guide names the same command. The en/es guides and the coordinator's host guides state it.

### Evidence

- V002 pass; job tier exit 0 in 174 s
