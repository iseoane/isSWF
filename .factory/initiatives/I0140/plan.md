# I0140: Model and effort of the worker by size and kind of job

Type: research

Integration: initiative-branch

## Decisions

- 2026-12-28: Origin and start of I0140. The operator asked for proposals 6 and 5 of `docs/es/future-actions.md`: "Prepara la iniciativa 6 y la 5 y las vas a ejecutar en ese orden". I0139 goes first. This start covers the merge into `main` on green CI and no release.
- Coordinator 2026-12-28: the proposal itself asks to compare the recorded runs before anything is built, so J001 only reads records and makes no model call. J002 is added only if J001 supports it, and the operator approves the models and efforts of the table.
- Coordinator 2026-12-28: a first look shows that the recent Claude workers ran almost all with `sonnet` at medium effort, so the records may hold no group to compare with. That the records cannot answer is a valid result of J001. The operator then decides whether to pay for a trial or to drop the proposal.
- 2026-12-28: the user chooses in the setup. While I0139 ran, the operator wrote: "Para la 5, podríamos dejar que el usuario decida en el setup si auto o modelo fijados? Digo porwue con susceipcionescpequeñas ¿colo lo. Tenemos. En cuenta? Igual mejor que decida el usuario no?". The coordinator agreed. The setup asks between fixed models, which stays the default and gives a predictable use of a small subscription, and an automatic choice by size and kind of job, which uses only models and efforts that the user approved. J001 still runs first, because it tells what the automatic choice can hold. J002 takes the choice in the setup.
- 2026-12-28: other projects. The operator asked "Como lo hace infinitary de kunchenguid? Y pstack de poteto?". The coordinator read `docs/routing.md`, `docs/kind-classifier.md` and `docs/model-lists.md` of infinitary-labs/infinitary-apps (68087584) and `skills/setup-pstack/SKILL.md` of cursor/plugins, folder pstack (3f7f415a). Infinitary chooses for each task: a small model names the kind of work, fixed rules turn the kind into a level, and the level and the remaining allowance choose the model; a model that the user names or pins goes first, and the most expensive level is never chosen alone. It does not use the size. pstack chooses once in its setup, a model for each role, and a budget (`large`, `medium`, `small`) that lowers the effort of every role by zero, one or two steps.
- 2026-12-28: earlier comparisons. The operator wrote: "Que yo recuerde a lo largo de las iniciativas hemos ido comparando modelos y esfuerzo para worker y revisores y sacando conclusiones, pues des ampliar la búsqueda?" and "Juraría que hemos hecho lo mismos no solo para worker si no también para revisores". Both are right, so the first look above was too narrow. J001 starts from these results and does not repeat them:
  - Worker, DeepSeek medium against high (retrospective 2026-12-06-i0086-i0081, F3): 1.8 failed reviews per job in 6 jobs against 0.33 in 3 jobs. The jobs differ in size and content.
  - Worker, Sonnet medium against high (I0104 J005, the same brief and base): both passed the first review at almost the same cost (0.71 and 0.72 USD); high edited files outside the brief. One pair.
  - Worker, Opus against Sonnet (I0108, decision of 2026-12-18): Opus low failed with 3 blocking findings (2.51 USD); Opus medium had none on content (4.11 USD); Sonnet medium cost 0.18 to 1.57 USD in 9 jobs, and 2 of them passed the first review. The operator kept Sonnet medium as the default and Opus medium for size M or design-heavy jobs. One job for each Opus effort.
  - Reviewer, Opus medium against `gpt-6.2-sol` medium and high (retrospective 2026-12-13-i0094, P2, one frozen candidate): both efforts of `gpt-6.2-sol` found every case known from three rounds, medium in 133 s and high in 232 s; Opus medium took 273 s and missed some.
  - Reviewer, Opus low against medium (I0133, 2026-12-26): 5 of 8 defects against 6 of 8, and 1 of 6 against 5 of 6 in the repetitions, for about 11% more cost.
- 2026-12-28: different models for worker and reviewer. The operator wrote: "Aunqje revisroe y worker mejor que no usen el mismo modelo no?". The coordinator agrees: a second model is less likely to share the blind spots of the first. The records do not measure this. It is a preference of the automatic table: it avoids the same model in both roles when the user has another approved one, and it says so when there is none. It conflicts with Opus medium as the worker of size M jobs, because the Claude reviewer is also Opus medium; in I0108 J023 the worker and the reviewer were both Opus, so its good result may be too favourable. The `codex` and `opencode` entries of this project also name one model for both roles.
- 2026-12-28: the automatic table is looked at again. The operator proposed: "podríamos hacer que cada x retrospectivas si estamos en auto o antes de reconfigursr a auto, se revisen los modelos y effort del repo donde está por si necesita menos o más ¿como lo ves?". The coordinator agreed with four limits. It counts reviewed jobs and not retrospectives, because many retrospectives are skipped; about 20 jobs is the first figure, and J001 can correct it. It proposes and never changes the table alone. It says that there is not enough data when a group is small. It judges the worker only, because a reviewer that finds less can be a worse one; for the reviewer it only suggests an exam with known cases. It runs when an initiative closes, and when the user changes to automatic, and it reads records without a model call. Asked to add it as J003, the operator answered: "Dale! Todo aprobado y la retro haz una por todo cuando acabes la 140".
- 2026-12-28: the same answer approves the proposed first table, which J001 can correct with its result. Size S: worker Sonnet medium, reviewer Opus medium. Size M or design-heavy: worker Opus medium and reviewer `gpt-6.2-sol` medium when the user has Codex, and otherwise the same as S. With one approved model only, both roles use it and the setup says so. Fixed models stay the default.
- Coordinator 2026-12-28: J002 already follows the approved table by hand, with an `Override:` line for each call: worker `opus` medium and reviewer `gpt-6.2-sol` medium on Codex. The kind of job gets a field in the brief, `Job kind:`, because J001 found that no record has it. The selection of this repository does not change; the operator chooses its mode when I0140 closes.
- 2026-12-28: only Claude Code. The operator wrote: "Estoy sin codex si algún día vuelvo a tener ya te diré, de momento solo claude code". The reviews of J002 run on Claude, by the fallback that its brief names, and J003 uses `sonnet` medium as the worker and `opus` medium as the reviewer. J002 had already started with `opus` as the worker.
- 2026-12-28: no trial of a cheaper worker. The operator asked what `sonnet` with low effort would save. No run of it is recorded; the coordinator estimated about 0.07 USD per job, lost with about 4 more failed first reviews in 100, and proposed to keep `sonnet` medium and `opus` medium, to drop P1 and to have J003 look at the passed first reviews and at the cost of each job until it passes. The operator answered "Ok".
- 2026-12-28: two reviewers on J002. The operator asked: "Y lanzar la revisión con ambos modelos y ver que nos lleva hasta la resolución??". Each round of J002 runs with `opus` medium, whose report is the review of record, and with `sonnet` medium on the same candidate and task. The rules are in [reviewer-comparison.md](reviewer-comparison.md), written before the first report. This adds one review call for each round to the budget of the brief.
- 2026-12-28: a stronger worker only for hard jobs. `opus` medium as the worker of J002 cost 4.85 USD, against about 0.75 USD for `sonnet` medium on average in I0108. The operator wrote "Ostras mucho más caro" and then "Igual para los M+ más que para M- o M??". The coordinator agreed and proposed to mark those jobs in the brief and not with a new size. A job is `hard` when its result depends mainly on choosing a data shape, a contract or a boundary, or when it changes a guard, a permission or a launch together with a host or platform boundary. The row `hard` replaces `design` and the rows M and L of the first table; M and L jobs use the fixed models. Brief r2 of J002 has it.
- Coordinator 2026-12-28: a `sonnet` medium worker makes the correction of J002, and its brief r2 adds that one call.
- Coordinator 2026-12-28: J003 is M and not S, because it adds a command that the closing steps and the setup use. Its limits are the coordinator's: fewer than 10 jobs is not enough data; less than half passed suggests a stronger worker; 90% or more of 20 suggests a trial of a cheaper one. With them `sonnet` medium in this project would stay for S (81%) and would be questioned for M (48%). J003 also corrects what the last review of J002 left: the flow reads the selection of the primary checkout.
- 2026-12-28: the three closing questions. The coordinator asked whether this repository stays with fixed models, whether to give `sonnet` the exam of the reviewer with the known defects of I0133, and whether P2 waits as a future action. The operator answered: "1 ok, 2 si, 3 arréglalo ya". So `.factory/dispatch-selection.json` stays as it is; the exam is J005; P2 is fixed now, in J004.
- Coordinator 2026-12-28: J004 also corrects the Windows failure of pull request 137, because both are a few lines and the pull request waits for that correction.
- Coordinator 2026-12-28: the exam of J005 keeps `opus` medium as the reviewer. The operator said beforehand that this repository stays with fixed models, so nothing changes in the selection.
- Operator 2026-12-28: retrospective accepted. One record covers I0139 and I0140, after I0140 closes.

## Proposals

- P1: the setup also asks for a budget as pstack does, which lowers the effort of every role by a fixed number of steps. It serves a small subscription without measuring its allowance. Discarded 2026-12-28 by the operator: "Ok". It lowers the effort, and the effort changes the cost little.
- P2: `isswf-record-new create` refuses a model whose name has a bracket, such as `opus[1m]`, although the selection file accepts it and `isswf dispatch` can launch it. A project that uses such a model cannot create its records with the command. Found by the review V002 of J003; it is older than I0140. Accepted 2026-12-28 by the operator; I0140 J004. The operator's words: "arréglalo ya".

## J001

- Status: completed
- Size: S, a reading of existing records with a decision rule written before the result
- Objective: Know whether small jobs done with less effort or a cheaper model pass their first review as often as now
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The rule that decides between building the table, a trial and dropping the proposal is committed before any result is computed.
- Each job counts by the model and effort of its recorded run, not by its profile, and work of the coordinator is separate.
- The count of failed first reviews agrees with the retrospective of 2026-12-26 for I0108 to I0134, or the difference is explained.
- The result starts from the earlier comparisons in the Decisions and says which ones the new count supports, contradicts or cannot test.
- The result states how many jobs each group has, what else changed between groups, and what the records cannot show.

### Evidence

- [results.md](results.md): the first table stays; the size changes how often a first review passes (81% of S jobs against 48% of M jobs with the same worker and reviewer); no record has the kind of job.
- Attempt [A001](jobs/J001/A001.md). The brief requires no independent review.

## J002

- Status: completed
- Size: M, the setup, the selection file and the check before each launch, on every host
- Objective: The user chooses in the setup between fixed models and an automatic choice by size and kind of job
- Depends on: J001
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The setup asks between fixed models, the default, and an automatic choice; a project that does not choose keeps its models.
- In automatic mode a launch uses the model and effort of the table for the size and kind of the job, only among those that the user approved, and its record says which ones and why.
- The setup says when one model serves worker and reviewer, and what that costs.
- It works on Linux and Windows, on every host of the selection file, and in a project of another kind.

### Evidence

None.
- V001 and V002 pass (opus medium), job tier stamped at 7636a1e3; Windows and the full suite are left to the CI of the initiative pull request
- merge risk: high (V002)

## J003

- Status: completed
- Size: M, one new reading of the records and two instructions that use it
- Objective: The models and efforts of the worker are looked at again with the results of the project itself
- Depends on: J002
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When an initiative closes in automatic mode and enough jobs were reviewed since the last look, and when the user changes to automatic, the coordinator gets a proposal from the records, without a model call.
- It says that there is not enough data for a group below the minimum, and it changes nothing without the user.
- For the reviewer it only suggests an exam with known cases.

### Evidence

None.
- V001 and V002 pass (opus medium), job tier stamped at d839d512; merge risk: medium
- merge risk: medium (V002)

## J004

- Status: completed
- Size: XS, two patterns and one condition of a test
- Objective: A record can name a model such as `opus[1m]`, and the launch test passes on Windows
- Depends on: J002
- Brief: [brief-r2.md](jobs/J004/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-record-new create` accepts a model with brackets, the initiatives pane shows it, and the command still refuses spaces, code marks and line ends.
- The launch test of the automatic choice passes on Windows, where the stand-in of OpenCode cannot run.

### Evidence

None.
- V001 pass without findings (opus medium), job tier stamped at 35b58a61; Windows is left to the CI of the pull request; merge risk: low
- merge risk: low (V001)

## J005

- Status: completed
- Size: S, one exam with cases that exist
- Objective: Know how many of the known defects `sonnet` medium finds as a reviewer, compared with `opus` medium
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The nine valid cases of I0133 run with `sonnet` medium under the conditions of that exam, and each difference with them is stated.
- The rule that decides what the result means is committed before the first run.
- The result gives the defects found, the false blocks and the cost next to the ones of `opus` medium, and changes no selection.

### Evidence

- [reviewer-exam-sonnet.md](reviewer-exam-sonnet.md): 5 of 8 defects in the first pass against 6 of 8 of `opus`, and 3 of 6 against 5 of 6 in the repetitions, for about 46% less cost. The rule asked for 4, so `opus` stays.
- Attempt [A001](jobs/J005/A001.md). The brief requires no independent review.
- Initiative: pull request 137 merged at 1c591feb9a335508d068d81f8182aa62325296ab on green CI at its exact head 243e66e1375aa25fdc85e4ce846d0315df86d594, Windows included; close verification with 95 of 95 checks at the merge.
