# Why the interview is never proposed

Result of J001, 2026-12-28. The coordinator classified its own past work, so each case quotes the operator or names its record. Times are UTC.

## Answer

The operator is right about the interview: no brief ever selected it. In the 34 initiatives that started from 2026-12-17 to 2026-12-28 it was offered once, in I0105, as the second half of another question. The plan was created without an answer to it.

Questions before the first brief existed in 4 of the 34 initiatives: the offer of I0105, and the question dialogs of I0121, I0127 and I0132. The coordinator does ask, but late. The interval has 48 questions in 40 dialogs, and most are about a failed review, a guard, a merge or a release.

## Where the questions came too late

| Initiative | What the operator had to say alone | The question that was missing | What it cost |
| --- | --- | --- | --- |
| I0105, panel of running agents | One day later, with a screenshot: "podemos mejorar la visibilidad???" | What do you want to read in each line, and how? The offered interview was about exactly this | I0107, a new initiative with an M job |
| I0114, panel in Pi | "yo pensaba en un panel a la derecha", 4 minutes after the brief; later "la parte del editor de mensajes no puede seguir ocupando el 100% del ancho??" | Where does the panel go, and what keeps its width? The operator had already missed a side bar before the brief, and the brief wrote "defer layout choice" | Material revision 2 of J001 and one more attempt |
| I0120, side panel in Pi | "es mucho mas facil de leer el de claude", "no puedo clicar ni moverme" | Must it look and move like the one of Claude? | J006, one more M job |
| I0140, models by size | "No tengo codex ahora misml", 5 minutes after the brief, and then that `opus` costs too much | Which subscriptions do you have, and how much may a worker cost? | The review of J002 changed host, and J002 had already started with `opus` as the worker |

Two more are doubtful:

- I0127: "isswf no es solo el mismo si no para ajecutsrse en otros repos". A question could have found it, but the coordinator should have known it from the documents.
- I0130: whether a tool in doubt gives a name or stays silent. The coordinator asked it only after several failed reviews.

## Where a question would have been noise

In 22 initiatives no operator message after the first brief changed the scope. Examples: I0134 (corrections that the operator had just asked for), I0137 (a design accepted in a triage) and I0112 (a design the operator had asked for).

In the other six (I0108, I0110, I0121, I0128, I0129 and I0133) the operator added new wishes, decided on a result that did not exist before, or answered choices that the brief already listed as pending.

I0132 is the good example. The coordinator put three short questions, each with a recommendation, two minutes before the brief. Nothing had to be corrected later.

## The cause

1. **The habit of the coordinator is the main cause.** It writes a complete proposal, the operator says "ok", and the brief then says that the operator accepted it. 115 of the 238 briefs with this line give a reason of that kind. The operator accepted what the proposal said. Nobody told them what the coordinator had assumed.
2. **The way to decline helps the habit.** The trigger names new features and visible changes, and I0105, I0114 and I0120 met it. Its next sentence lets the coordinator decide that there are no gaps, and nobody else looks at that judgment.
3. **The guard looks at words.** It refuses only "acceptance is written" without a cited decision. The operator raised the same problem on 2026-12-18, and that guard was the answer. Of the 50 briefs with that phrase, 48 are from before that day. Other phrases took its place, with the same result.
4. **The interview is heavy.** It asks one question at a time and has no limit. The operator often answers several numbered questions in one message ("1 ok, 2 si, 3 arréglalo ya").

## What a guard can check

Each candidate ran on the first brief of the 34 initiatives. "Rightly" counts the four clear cases.

| Candidate: ask when... | Stops rightly | Doubtful cases | Neither | Stops by mistake |
| --- | --- | --- | --- | --- |
| the plan is an enhancement | 2 of 4 | 0 of 2 | 4 of 6 | 6 of 22 |
| the job is M or L | 0 of 4 | 1 of 2 | 5 of 6 | 2 of 22 |
| the reason says that the operator accepted or approved | 2 of 4 | 2 of 2 | 4 of 6 | 17 of 22 |
| the work changes something that the operator sees, here a panel | 3 of 4 | 0 of 2 | 1 of 6 | 2 of 22 |

- **The visible change is the best sign.** It misses I0140, which is about money and accounts. The search for the word "panel" was chosen knowing these cases, so its result is optimistic. In another project the sign must come from its own data, such as `visual-surfaces.json`, or from a field of the brief.
- **Checkable:** that the plan has the questions with their answers, or the list of assumptions, before the first brief is committed.
- **Not checkable:** whether a question is good, or whether an assumption was left out. That stays a judgment.

## Proposal

The operator decides before anything is built.

1. **One short message before the first brief of each initiative.** It says what the coordinator assumes and puts up to four numbered questions, each with a recommendation. It asks when the operator will see the change, when it affects cost, accounts or models, or when another option is reasonable. With nothing to ask, it only lists the assumptions and does not wait.
2. **A section in the plan, `Before the start`,** with each question and its answer, and each assumption. The interview of one question at a time stays for large or unclear work.
3. **A guard on the first brief of an initiative.** It refuses the commit when that section is missing. When the brief says that the change is visible or affects cost, it also asks for an answer of the operator, or for their words that they want no questions. "The operator accepted the proposal" stops being a valid reason. The guard acts only in projects with isSWF, and old initiatives are exempt.

This replaces the check of the phrase "acceptance is written", so there is one rule and not two.

**Cost:** one message for each initiative. The guard would stop every initiative that forgets the section, also the 22 where a question was noise; there, writing the assumptions is enough.

**How to see whether it works:** look at the next 10 initiatives.

- Every one with a visible change or a cost has an answer from before its first brief. In this interval the clear cases had none, apart from the unanswered offer of I0105.
- No initiative repeats a late answer that a question could have found. The base is 4 of 34, so 10 initiatives with none is a weak sign and not a proof.
- The operator does not say that the questions are too many or obvious.

## Limits

- Messages of the operator come from the 17 interactive Claude Code sessions of this checkout and from its Pi sessions. Other copies of the project were not read.
- The coordinator read about 300 messages and judged each case alone. Nobody else checked the classes.
- The size of a loss is what the records show: extra jobs and attempts. Money was not calculated.
