# I0077: Fewer mid-work questions to the operator

Type: research

## Objective and authority

Find out why factory runs often stop mid-work to ask the operator questions that could have been settled before work started, and recommend changes. Operator request 2026-12-03 ("ok al job de investigacion"). Plan only; dispatch needs the operator's start.

## Decisions

- The researcher default moved from haiku/high to sonnet/high (PR #474) as a separate change; this research does not assume it fixes the problem.
- Include in scope a "stop the line" stage: research or triage ends before a worker starts when it finds an open decision, so questions arrive together at the start (source: poteto, "Loops You Can Trust").
- "Show me your work" artifacts (video, screenshots, traces) stay a per-project decision, not a factory default; out of scope here.

## J001

- Status: awaiting-human
- Objective: A research report classifies recent operator questions by cause and recommends where in the flow each avoidable kind should be settled.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Operator decides whether to start the recommended jobs J-A (brief grounding and batched decisions after research), J-B (dispatch-time protected-path and budget note, observe mode) and J-C (record the question when asking), sequenced after I0080 J001; see jobs/J001/research-report.md.

### Acceptance

- Every `awaiting-human` question and mid-attempt operator question recorded in the sampled initiatives is classified as product decision, authorization, or answerable by investigating code or records, with its source.
- For the avoidable kind, the report names the stage that should have answered it and the cause observed (no research run, research model, brief prepared before research, or coordinator rule not applied).
- The report evaluates a pre-worker "stop the line" stage against the current coordinator flow and recommends S/M follow-up jobs, or none.

### Evidence

- A001 (researcher sonnet/high, run claude agent=a272a4b38f7dd474b): partial; register of 10 mid-attempt items, 3 avoidable by brief grounding, recommends J-A/J-B/J-C, no mandatory research stage. Report: jobs/J001/research-report.md.
