# Why the interview is never proposed

Result of J001, 2026-12-28. The coordinator classified its own past work, so each case quotes the operator or names its record. Times are UTC.

## Answer

The operator is right about the interview: no brief ever selected it. In the 34 initiatives that started from 2026-12-17 to 2026-12-28 it was offered once, in I0105, as the second half of another question. The plan was created without an answer to it.

Other questions did come before the first brief, in the chat or in a dialog:

- In 10 of the 34, the coordinator asked something about the content: I0105 (the offer), I0108, I0113, I0117, I0121, I0127, I0128, I0129, I0132 and I0138. Most of these began with an idea or a list of the operator.
- In the other 24 it asked only for permission ("¿La creo?", "¿Arranco?") or nothing.

The question dialog comes late as a rule. The interval has 48 questions in 40 dialogs, and most are about a failed review, a guard, a merge or a release.

## Where the questions came too late

| Initiative | What the operator had to say alone | The question that was missing | What it cost |
| --- | --- | --- | --- |
| I0105, panel of running agents | One day later, with a screenshot: "podemos mejorar la visibilidad???" | What do you want to read in each line, and how? The offered interview was about exactly this | I0107, a new initiative with an M job |
| I0114, panel in Pi | "yo pensaba en un panel a la derecha", 4 minutes after the brief; later "la parte del editor de mensajes no puede seguir ocupando el 100% del ancho??" | Where does the panel go, and what keeps its width? The operator had already missed a side bar before the brief, and the brief wrote "defer layout choice" | Material revision 2 of J001 and one more attempt |
| I0120, side panel in Pi | "es mucho mas facil de leer el de claude", "no puedo clicar ni moverme" | Must it look and move like the one of Claude? | J006, one more M job |
| I0140, models by size | "No tengo codex ahora misml", 5 minutes after the brief, and then that `opus` costs too much | Which subscriptions do you have, and how much may a worker cost? | The review of J002 changed host, and J002 had already started with `opus` as the worker |

Three more are doubtful, because the coordinator should have known the answer from the documents, or could not have seen the question so early:

- I0125: "Recuerda que todas las guards, hooks de isswf solo si isswf esta instalado y configurado en dicho repo", 3 minutes after the first brief.
- I0127: "isswf no es solo el mismo si no para ajecutsrse en otros repos".
- I0130: whether a tool in doubt gives a name or stays silent. The coordinator asked it only after several failed reviews.

Of the four clear cases, three had no question about the content before the brief, and the fourth is the offer without an answer. The numbers are too small to prove that asking avoids the correction.

## Where a question would have been noise

In 21 initiatives no operator message after the first brief changed the scope.

- In 4 of them the coordinator had asked first: I0113, I0117, I0132 and I0138. I0132 is the good example: three short questions, each with a recommendation, two minutes before the brief.
- In the other 17 nobody asked, and nothing was missing. Examples: I0134 (corrections that the operator had just asked for) and I0137 (a design accepted in a triage).

In the other six (I0108, I0110, I0121, I0128, I0129 and I0133) the operator added new wishes, decided on a result that did not exist before, or answered choices that the brief already listed as pending.

## The cause

1. **The habit of the coordinator is the main cause.** It writes a complete proposal, the operator says "ok", and the brief then says that the operator accepted it. 115 of the 238 briefs with a line about the interview give a reason of that kind. The operator accepted what the proposal said. Nobody told them what the coordinator had assumed.
2. **The way to decline helps the habit.** The trigger names new features and visible changes, and I0105, I0114 and I0120 met it. Its next sentence lets the coordinator decide that there are no gaps, and nobody else looks at that judgment.
3. **The guard looks at words.** It refuses only "acceptance is written" without a cited decision. The operator raised the same problem on 2026-12-18, and that guard was the answer. Of the 50 briefs with that phrase, 48 are from before that day. Other phrases took its place, with the same result.
4. **A second rule failed in the same way.** Since I0077 (2026-12-07) a brief lists each open assumption under "Pending decisions", and the coordinator puts them together to the operator before a worker starts. Of the 34 first briefs, 30 say "None" there and 2 name something; 2 use another form. The operator does not see that field, so nobody objects.
5. **The interview is heavy.** It asks one question at a time and has no limit. The operator often answers several numbered questions in one message ("1 ok, 2 si, 3 arréglalo ya").

## What a guard can check

Each candidate ran on the first brief of the 34 initiatives. "Rightly" counts the four clear cases.

| Candidate: ask when... | Stops rightly | Doubtful cases | Neither | Stops by mistake |
| --- | --- | --- | --- | --- |
| the plan is an enhancement | 2 of 4 | 0 of 3 | 4 of 6 | 6 of 21 |
| the job is M or L | 0 of 4 | 1 of 3 | 5 of 6 | 2 of 21 |
| the reason says that the operator accepted or approved | 2 of 4 | 3 of 3 | 4 of 6 | 16 of 21 |
| the brief talks about a panel | 3 of 4 | 0 of 3 | 1 of 6 | 2 of 21 |
| the brief names a file of a panel | 1 of 4 | 0 of 3 | 2 of 6 | 2 of 21 |
| the title or the objective names a cost, an account or a model | 1 of 4 | 0 of 3 | 1 of 6 | 1 of 21 |
| it talks about a panel, or names a cost, an account or a model | 4 of 4 | 0 of 3 | 2 of 6 | 2 of 21 |

- **What the operator sees or pays is the best sign.** The words were chosen knowing these cases, so the last row is optimistic, and a list of words does not work in another project.
- **The paths of the brief are a weak sign.** They found 1 of 4. A project may list its visible files in `visual-surfaces.json`, but it is optional and this repository has none.
- **A guard can check** that the plan has the questions and answers, or the list of assumptions, before the first brief is committed.
- **A guard cannot check** whether the coordinator judged well that a change is visible or has a cost, whether a question is good, or whether an assumption was left out.

## Proposal

The operator decides before anything is built.

1. **One short message before the first brief of each initiative.** It says what the coordinator assumes and puts up to four numbered questions, each with a recommendation. It asks when the operator will see the change, when it affects cost, accounts or models, or when another option is reasonable. With nothing to ask, it only lists the assumptions and does not wait.
2. **A section in the plan, `Before the start`,** with each question and its answer, and each assumption. The interview of one question at a time stays for large or unclear work.
3. **A guard on the first brief of an initiative.** It refuses the commit when that section is missing or empty. When the brief declares a visible change or a cost, or touches a file of `visual-surfaces.json`, it also asks for an answer of the operator, or for their words that they want no questions. "The operator accepted the proposal" stops being a valid reason. The guard acts only in projects with isSWF, and old initiatives are exempt.

**The weak point:** the coordinator still declares whether the change is visible or has a cost, and that is the same judgment that failed. The guard does not solve it. The list of assumptions does, in part, because the operator reads it and can object before the work starts.

Two written rules have failed already, so another sentence in a skill is not enough. The difference here is that the operator receives the assumptions.

This replaces the check of the phrase "acceptance is written", so there is one rule and not two.

**Cost:** one message for each initiative, also in those where a question is noise. There, the list of assumptions is enough and nobody waits.

**How to see whether it works:** look at the next 10 initiatives.

- Every one that the operator can see or that has a cost has an answer from before its first brief. In this interval none of the four clear cases had one.
- No initiative repeats a late answer that a question could have found. The base is 4 of 34, so 10 initiatives with none is a weak sign and not a proof.
- The operator does not say that the questions are too many or obvious.

## Limits

- The messages come from the 17 interactive Claude Code sessions of this checkout and from its Pi sessions. Other copies of the project were not read.
- The first extraction lost the messages that the operator sent while the coordinator worked, 88 in the interval. They were added, and the classes and the table were made again. Of 172 quotes in the plans of these initiatives, 24 have no exact match. Most are questions of the coordinator or quotes with corrected spelling.
- The coordinator read about 390 messages and judged its own work. Nobody else checked the classes.
- The size of a loss is what the records show: extra jobs and attempts. Money was not calculated.
