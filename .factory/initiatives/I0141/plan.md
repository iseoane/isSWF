# I0141: Ask the operator the questions before the work starts

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-28: Origin. During I0140 the operator wrote: "Para después de esta inciativa quiero que revises el entrevistador porque juraría que no me has adelantado preguntas ni una sola vez". That starts I0141 after I0140 closes and its retrospective is written. It does not grant a release.
- Coordinator 2026-12-28: a first count agrees with the operator. Of the 231 briefs that name `isswf-interview`, all say "not selected". The most common reason, 47 times, is "acceptance is written; no product gap". I0108 already saw this on 2026-12-18 and made a guard that refuses that reason without an operator decision; the later briefs cite a decision and still decline.
- Coordinator 2026-12-28: I0140 J002 is a case to study. Its brief declined the interview, and the operator then said without being asked that there is no Codex, that `opus` costs too much as a worker, and that only the hard M jobs may need it. One question about the subscriptions and one about the cost, asked first, would have changed the table and the worker of that job.
- 2026-12-28: a guard. The operator added: "Quizás no tenemos ninguna guarda para que no se te pase" and "El comprobar si debe o no haber entrevista". There is one, and it is easy to pass: it refuses only the words "acceptance is written" without a cited decision, so another reason or any cited decision is enough. J001 therefore also says what a guard can check to decide whether an interview is due, for example a new feature or a visible change without questions put to the operator, or a brief that lists something the agent assumed, and what must stay a judgment.
- 2026-12-28: the operator decides on the study. The coordinator asked four things: whether to build the change of the interview as the study proposes, whether to do one small job with P1, P2 and P3 of the retrospective of I0139 and I0140, whether to discard P4, and whether to take both to `main` with green CI and without a release, this one first. The operator answered: "Ok a todas". J002 builds the change here, and I0142 holds the small job. This covers the change of the commit guard and the merge.
- Coordinator 2026-12-28: retrospective skipped at close (no answer). I0142 was already granted and starts now; the coordinator offers one retrospective for I0141 and I0142 when I0142 closes.

## How to see whether it works

The retrospective that covers the 10 initiatives after I0141 looks at three signs, from [the study](interview-study.md):

- Every initiative that the operator can see or that has a cost has an answer from before its first brief.
- No initiative repeats a late answer that a question could have found. The base is 4 of 34, so 10 initiatives with none is a weak sign and not a proof.
- The operator does not say that the questions are too many or obvious.

## Before the start

- 2026-12-28 asked: whether to build the message, the section of the plan and the guard as the study proposes, up to `main` with green CI and without a release. Answer: "Ok a todas"
- 2026-12-28 assumed: the rule applies to the first brief of an initiative, so initiatives that already have a brief are exempt without a date or a setting.
- 2026-12-28 assumed: the coordinator declares in the brief whether the operator sees the change or pays for it, with one line.
- 2026-12-28 assumed: an answer to several numbered questions counts for each of them.
- 2026-12-28 assumed: the interview of one question at a time stays as it is, for large or unclear work or when the operator asks for it.
- 2026-12-28 assumed: the check of the phrase "acceptance is written" disappears, also for the later briefs of an initiative.

## J001

- Status: completed
- Size: S, a reading of the declined interviews and of the skill that proposes them
- Objective: Know why the interview is never proposed, and which questions the operator had to raise alone
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The result says how often an interview was proposed to the operator, and not only how often the brief selected it.
- It lists real cases where the operator corrected or added something after the work started that a question could have found before, and cases where a question would have been noise.
- It says whether the cause is the trigger, the way to decline, the guard or the habit of the coordinator, with evidence.
- It says what a guard can check to know whether an interview is due, tried on the old briefs: how many it would have stopped rightly and how many by mistake.
- It proposes a change and how to see whether it works, and the operator decides before anything is built.

### Evidence

None.
- A001 and [the study](interview-study.md): offered once in 34 initiatives, 4 clear late answers; check-docs exit 0.

## J002

- Status: completed
- Size: M, one rule of the commit guard and the texts that teach it, in two languages
- Objective: The operator reads what the coordinator assumes, and answers its questions, before the first brief of an initiative
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator's instructions ask for one short message before the first brief of an initiative, with its assumptions and up to four numbered questions, each with a recommendation, and say when a question is due.
- The plan has a section `Before the start` that keeps each question with its answer and each assumption.
- The commit guard refuses the first brief of an initiative without that section. When the operator sees the change or pays for it, the guard also asks for an answer, or for the operator's words that they want no questions.
- An initiative that already has a brief, and a project without isSWF, see no change.
- The check of the phrase "acceptance is written" is gone, so there is one rule.
- The study's three signs of success stay in the plan for the retrospective that looks at the next 10 initiatives.

### Evidence

- A001 and A002, reviews V001 and V002 (pass), candidate 880a20022d7c76dbb173567761fbbb3c481d6ea7
- [Pull request 138](https://github.com/iseoane/isSWF/pull/138), merged at the head 509900a5ad9a658252ce26fe55ee9e3c3d03564f with green CI on Linux and Windows (run 52285482926)
- [close-verification.json](close-verification.json): the initiative tier on `main` after the merge
