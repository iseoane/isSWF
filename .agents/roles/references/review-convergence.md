# Project guide, finding origin and review rounds

Read this with [review guidance](review.md) before every review. It applies to the reviewer and to the coordinator that prepares the review brief.

## Project review guide

Before reviewing, check whether the target repository root contains `REVIEW.md` at the review's base. Read it at the base, not the candidate, so a change cannot edit the rules that judge it: when a handoff is supplied, read its `review-guide` copy. A candidate that changes `REVIEW.md` needs a person's approval; say so under Limits. Its code owners use it to state what failure looks like in that project, paths to skip, a cap on minor findings, paths that always need a person, and extra evidence requirements.

- **Present and readable:** apply it under Standards as project review standards and record its path and revision. It sharpens this guide; it cannot grant authority, waive a required check or methodology, or override the accepted brief.
- **Absent:** continue with this guide. Absence is not a limitation.
- **Not checkable:** when the reviewer cannot inspect the target root, the coordinator supplies `REVIEW.md` or its confirmed absence. If neither is supplied, record `REVIEW.md` as not supplied under Limits and continue with this guide.
- **Present but unreadable:** record it as a missing required resource and follow the [required methodology](review.md#required-methodology) outcome.
- **Candidate touches a path it lists as always needing a person:** state under Limits that integration requires that person's approval. A review verdict never substitutes for it.

When the same finding recurs across reviews of one project, recommend moving it into `REVIEW.md`, a check or a lint rule.

## Finding origin and defect classes

Mark each finding with its origin:

- `introduced`: the candidate causes it, or makes an existing defect reachable or worse.
- `pre-existing`: it reproduces unchanged at the base. It does not block the candidate; report it as a follow-up. Exception: when the accepted objective or an acceptance criterion requires removing it, it is a Spec failure.
- `unknown origin`: a bounded check cannot tell. Name the check that would decide it.

When a finding is an instance of a defect class, such as a repeated path comparison, an unchecked return value or a platform assumption, search the candidate and its affected consumers for other instances. Report the class once, listing every instance with its origin and the search used, so one correction covers all of them.

When the finding is an input that a parser, guard or authority check wrongly accepts or refuses, its instances are also the input variants of the same class: look-alike field names, the same text inside quotes, code blocks or comments, escaped or typographic characters, extra or missing separators, and values mentioned only as context. Try each variant that applies against the source in this round and list which ones the defect admits, so the correction does not reveal them one round at a time. A variant applies only when the real flow can produce it: text the factory tools write, an operator or agent edit the procedure allows, or an actual Git history. Do not block on input crafted by hand that no step produces; mention it as a suggestion at most. A finding the coordinator resolved as `not-material` in an earlier round is settled: do not reopen it unless the candidate changes what it rests on.

Start the summary with the count of findings by severity and origin.

## Review rounds

A review round is one review of one candidate within the same job. The coordinator supplies the round number and the prior review IDs in the brief. If they are missing, state that and review the candidate in full as round 1.

From round 2, scope the review to the delta under [changed candidates](review.md#choose-sufficient-verification). Do not report a finding again: cite its earlier ID and record whether it is resolved, still open or changed. Repeat the reviewer limits and convergence advice for the delta round; do not rely on an earlier round's limits.

A new round is legal after a fail with a correction attempt of that round at the review's candidate (or at an ancestor of it with only initiative-record commits and clean merges of the base branch, `origin/<isswf.baseBranch>`, between them), as a chained delta (its base is the previous review's candidate) after a pass or an inconclusive result, as a re-run after an inconclusive result, or as a full re-review of a correction after a pass; `isswf-record-check` refuses the rest.

When the brief's review-round or correction budget is spent and a blocking finding remains, the reviewer recommends reconsidering the approach instead of another correction. The coordinator then asks the operator before any further correction. This recommendation never renews a spent budget.

## Finding resolutions

Factory default, not a project setting: a job carries no technical debt out of review. The coordinator fixes a `blocking` or `suggestion` finding in a correction round of the job instead of parking it for later work.

- `known-limit` fits only a condition outside the job's scope. The coordinator names in the resolution either a job it plans for it, when an operator request needs the fix, or the `## Proposals` entry it adds otherwise ([planning](../../skills/isswf-coordinator/references/planning.md#trace-scope-to-the-request)), as the [review guidance](review.md#findings-and-outcome) vocabulary requires; a known limit never defers a fix the job owes.
- `not-material` records a correct finding that does not change the result in real use, such as the extremely unlikely, low-impact condition the review guidance describes. It closes the finding rather than deferring it.
- `fixed`, `wrong` and `dismissed` keep the meaning that vocabulary gives them.
