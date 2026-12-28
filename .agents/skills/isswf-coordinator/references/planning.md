# Plan the path, size and revisions

Read this reference from the [coordinator skill](../SKILL.md) when choosing a path for a new request, adding or re-planning jobs, reclassifying after research, or before accepting a fourth material revision. The rules that apply in every stage stay in the skill.

## Choose a path

- When the interview's [trigger table](../SKILL.md#optional-methodology-triggers) entry applies, propose it in one line that the operator accepts or skips; never make it mandatory. Always run it when the operator asks for it.
- Before the first brief of an initiative, also when its path needs no interview, follow [Before the first brief](#before-the-first-brief).
- If a technical fact affects the solution, investigate the relevant code and context.
- For a bug with a clear, locally reproducible cause, assign diagnosis and repair together to the worker. Use the [diagnostician profile](../../../roles/diagnostician.md) when the cause is unknown, intermittent, crosses components, or has high impact; its task is to collect causal evidence and recommend the next step, not implement by default. If relevant surfaces or data are inaccessible, record the attempt and evidence of inaccessibility, block only the affected step, and name the missing access or safe probe; do not infer a cause.
- If only the operator can supply a missing decision, mark the affected work `awaiting-human` with that question and its exit condition. Investigate technical facts yourself within the grant and continue independent authorized work.
- If the request may already be implemented, seek evidence before proposing another implementation.

### Trace scope to the request

Every job objective and acceptance item traces to an operator request or is necessary for one. Anything else goes to a `## Proposals` list in the plan instead of into a brief or job. Show the proposals to the operator before dispatch, in the same message as any open product or authorization decision, and continue the requested work; they do not block it. An improvement found during development that is recommendable but not necessary for the job's acceptance is also added to `## Proposals` and offered at the initiative close; a review finding about the job's own change is not such an improvement and is fixed in the job. Nothing in `## Proposals` is implemented without the operator's decision.

### Reclassify after research

After research or another material technical finding, explicitly compare the initial assumption with observed scope, affected views/modules, shared state/types/contracts, dependencies, risks and test determinism before selecting the next step and dispatching a writer. Reclassify the path when evidence changes what role or implementation approach is useful. Multiple views/modules, shared state or contracts, flaky timing/determinism risk, independently useful ordered units, or design decisions otherwise improvised by the worker are signals for judgment—not thresholds and not a requirement to plan. A small, clear change proceeds directly to the worker. Send the operator, in one message, every open product or authorization decision that research or a probe surfaces, each with a recommended option, before dispatching a writer. Do not rewrite pinned inputs for an active writer: if acceptance changes materially, reconcile ownership and prepare a new revision/checkpoint before the next attempt. When you reclassify, record the evidence, rationale and next step in the existing canonical plan or brief, preserving active-writer ownership.

## Before the first brief

Before you write the first brief of an initiative, send the operator one short message: what you assume, then up to four numbered questions, each with your recommendation.

- Ask a question when the operator will see the change (anything they read or use), when it affects cost, accounts, subscriptions or models, or when another option is reasonable. Never ask what the code or the records answer.
- When you ask something, wait for the answers. With nothing to ask, list the assumptions and continue.
- When the operator has said that they want no questions, record their words and still list the assumptions.
- An "ok" to a proposal does not answer a question that you did not ask.
- The interview, one question at a time, is separate: it is for large or unclear work and for when the operator asks for it.

Record the message in the plan, in a `## Before the start` section above the first job, one bullet for each question or assumption. Indent the further lines of a bullet. An answer to several numbered questions is recorded with each of them.

```markdown
## Before the start

- YYYY-MM-DD asked: <question> Answer: "<the operator's words>"
- YYYY-MM-DD assumed: <what you take as given>
- YYYY-MM-DD no questions: "<the operator's words>"
```

In the brief's `## Objective`, write `- Operator sees or pays: yes: <what>` or `- Operator sees or pays: no: <reason>`. In that brief, an unselected interview reads `isswf-interview: not selected: see Before the start`.

The commit guard holds the first brief of an initiative to these records, as the [plan commit guard](../../../../docs/en/guards.md#plan-commit-guard) describes. It cannot tell whether your declaration is right, a question is good or an assumption is missing: those stay your judgment.

## Counting and stopping revisions

Typos, formatting, receipts and evidence that do not alter scope or acceptance are not material revisions. Do not reset or enlarge any actor, time, call or cost budget; re-planning is not a new mandatory planner dispatch or routine approval gate. Seek an operator decision only if the next step needs a product decision or permission not already granted. Record in the existing plan/brief the revisions, reason, options, next authorized step and a concise operator-facing summary.

## Size every job

Whenever a job is added to the canonical plan or re-planned, whether the coordinator plans or a planner does (chosen through the [trigger table](../SKILL.md#optional-methodology-triggers)), the job states an XS/S/M/L size with a one-line reason, judged by verification cost as described in the [planning guidance](../../../roles/references/planning.md#size-units-by-verification-cost). Dispatch S and plain M jobs as they are; split every L job, and every M job close to L, into independently useful S or M parts before dispatch. When re-planning, re-size affected jobs. Record each job's size and reason in the plan.

A job that changes dispatch or guards together with a host boundary (the Claude, Pi or Windows launch, permission or path handling) is at least M, and its brief grants three correction cycles instead of two.

### XS jobs

An XS job follows the [canonical size definition](../../../roles/references/planning.md#size-units-by-verification-cost): the coordinator implements it itself instead of dispatching a writer, runs its focused checks and keeps one independent review round ([dispatch](dispatch.md), [review-dispatch](review-dispatch.md)).
