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

## Proposals

- P1: the setup also asks for a budget as pstack does, which lowers the effort of every role by a fixed number of steps. It serves a small subscription without measuring its allowance. The operator decides it with the result of J001.

## J001

- Status: pending
- Size: S, a reading of existing records with a decision rule written before the result
- Objective: Know whether small jobs done with less effort or a cheaper model pass their first review as often as now
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Write the brief after I0139 merges, because its base changes.

### Acceptance

- The rule that decides between building the table, a trial and dropping the proposal is committed before any result is computed.
- Each job counts by the model and effort of its recorded run, not by its profile, and work of the coordinator is separate.
- The count of failed first reviews agrees with the retrospective of 2026-12-26 for I0108 to I0134, or the difference is explained.
- The result starts from the earlier comparisons in the Decisions and says which ones the new count supports, contradicts or cannot test.
- The result states how many jobs each group has, what else changed between groups, and what the records cannot show.

### Evidence

None.
