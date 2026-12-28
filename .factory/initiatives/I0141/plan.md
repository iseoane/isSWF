# I0141: Ask the operator the questions before the work starts

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-28: Origin. During I0140 the operator wrote: "Para después de esta inciativa quiero que revises el entrevistador porque juraría que no me has adelantado preguntas ni una sola vez". That starts I0141 after I0140 closes and its retrospective is written. It does not grant a release.
- Coordinator 2026-12-28: a first count agrees with the operator. Of the 231 briefs that name `isswf-interview`, all say "not selected". The most common reason, 47 times, is "acceptance is written; no product gap". I0108 already saw this on 2026-12-18 and made a guard that refuses that reason without an operator decision; the later briefs cite a decision and still decline.
- Coordinator 2026-12-28: I0140 J002 is a case to study. Its brief declined the interview, and the operator then said without being asked that there is no Codex, that `opus` costs too much as a worker, and that only the hard M jobs may need it. One question about the subscriptions and one about the cost, asked first, would have changed the table and the worker of that job.
- 2026-12-28: a guard. The operator added: "Quizás no tenemos ninguna guarda para que no se te pase" and "El comprobar si debe o no haber entrevista". There is one, and it is easy to pass: it refuses only the words "acceptance is written" without a cited decision, so another reason or any cited decision is enough. J001 therefore also says what a guard can check to decide whether an interview is due, for example a new feature or a visible change without questions put to the operator, or a brief that lists something the agent assumed, and what must stay a judgment.

## J001

- Status: awaiting-human
- Size: S, a reading of the declined interviews and of the skill that proposes them
- Objective: Know why the interview is never proposed, and which questions the operator had to raise alone
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: Does the operator accept the proposal of the study: one short message with the assumptions and up to four questions before each initiative, a section in the plan, and a guard that asks for it?
- Next step: Record the answer. With a yes, add the job that builds it; with a no, close the initiative.

### Acceptance

- The result says how often an interview was proposed to the operator, and not only how often the brief selected it.
- It lists real cases where the operator corrected or added something after the work started that a question could have found before, and cases where a question would have been noise.
- It says whether the cause is the trigger, the way to decline, the guard or the habit of the coordinator, with evidence.
- It says what a guard can check to know whether an interview is due, tried on the old briefs: how many it would have stopped rightly and how many by mistake.
- It proposes a change and how to see whether it works, and the operator decides before anything is built.

### Evidence

None.
- A001 and [the study](interview-study.md): offered once in 34 initiatives, 4 clear late answers; check-docs exit 0.
