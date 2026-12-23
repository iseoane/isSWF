# Review report

> Link the brief, plan and earlier reports for scope, authorization, budgets, identities and limits that are unchanged; record here only what this step changed, observed or decided. Restate a fact only when this record must stand alone for an independent reader or a recovery, and then say which source it comes from. Always fill the identity, base/candidate and pinned-input fields below with exact values, never a link in their place. Write each `Run:` line as plain text without backticks, one per host launch, as docs/durable-work.md defines under Record the launch identity, and delete the line when the ID is unknown.

> Rules the record check enforces, one line each; a refusal names the line to follow:
> - `report-not-found`: the report starts with `# Review report` alone on its own line, with nothing else on that line.
> - `trailing-whitespace`: no line of the record ends in a space or tab, which `git diff --check` refuses.
> - `home-path`: write a path inside your home directory as `~/...` with forward slashes, relative to the project when it is inside it, and any other one as `/home/<name>/...`; a new record that names somebody's directory below `/home`, `/Users` or `C:\Users` is refused.
> - `review-round-without-correction`: a round after a failed review follows a correction attempt that states `Review round: <n>`; a round after a pass or an inconclusive result is a delta from the earlier candidate or a re-run.
> - `memory-line-missing`: fill `Memory and index:` whenever the brief says Engram or Codegraph was available.
> - `run-id-unknown`: omit the `Run:` line when the launch ID is unknown, and never write `unknown` in it.
> - `method-assessment-missing`: when the brief selects a method, fill `Selected-method evidence assessment:`; an empty value or the template placeholder states nothing.
> - `merge-risk-level-unfilled`: fill `Overall level:` in `## Merge risk` with `low`, `medium` or `high`, optionally followed by the reason for a raise; a missing line, an empty value, the template placeholder or another word states no level.
> - `merge-risk-dimension-unfilled`: grade `Impact:`, `Verification:`, `Rollback cost:` and `Alignment:` in `## Merge risk`, each starting with `low`, `medium` or `high` and one line of evidence; a missing line, an empty value, the template placeholder or another word grades nothing (`Error detection:` may be `N/A`).
> - `merge-risk-below-floor`: the coordinator writes one `Mechanical floors:` bullet first in `## Merge risk`, computed from the candidate's changed paths, test changes and recorded checks: `none (...)`, or one `<dimension>:<level> (<reasons>)` segment per floored dimension, joined with ` | `, the dimensions being `overall`, `rollback-cost` and `verification`; it is kept from the prepared record, and the `Overall level:` and the dimension grades are never below it.
> - `merge-risk-below-computed`: the `Overall level:` is never below the level the rubric computes from your grades: the weighted mean of `Impact:` (2), `Verification:` (2), `Rollback cost:` (1.5), `Alignment:` (1) and a graded `Error detection:` (1), with `low` as 1, `medium` as 2 and `high` as 3, is `low` below 1.5, `medium` below 2.25 and otherwise `high`; raise it with a reason, never lower it. Reviews stamped before 2026-12-20T13:45:00Z keep their wording.
> - `template-field-missing`: keep every label of this template exactly as written, in its order.

## Candidate identity

- Job ID and review ID:
- Run: claude agent=<id>
- Review round in this job, and prior review IDs:
- Project `REVIEW.md` consumed (path and revision), or absent:
- Brief path and exact revision:
- Base commit SHA:
- Candidate commit SHA, or reproducible snapshot identity:
- Exact diff source and consumed (unbound reviews; identify supplied diff, base and candidate):
- Candidate paths reviewed:
- Trusted authorization reference (operator conversation or record ID, or external path; if tracked in Git, full Git SHA):
- Reviewer profile, model, and effort:
- Review timestamp:

## Standards

- Verdict: pass, fail, or inconclusive:
- Finding count by severity and origin (`introduced`, `pre-existing`, `unknown origin`):
- Findings with ID, path, location, severity, origin, evidence and defect class instances, and the `rule:` or `check:` ID that produced the finding when one applies:
- Defect classes swept: `<one entry per finding class, with the sibling cases checked and the search used; required when the verdict is fail; `None.` for a pass or an inconclusive result>`
- Earlier findings carried forward (ID and current state: resolved, open or changed):
- Selected-method evidence assessment: `<assess under Standards as the review guide's Selected-method evidence section defines; record exact command, assertion and provenance for each rerun, or “not re-run” with the actual CI/coordinator evidence relied upon>`
- Retained substitute evidence assessment, when used for missing RED: `<verify what the attempt template's Retained substitute evidence field requires: the harness and run log retained in committed tests/ evidence or ignored tooling/.local/<job>/, their linked paths, the archived commit, the unmutated baseline run, the injected change and the result. Evidence left only in disposable scratch space does not satisfy it. Record personal verification or attribute supplied observations>`
- Required-resource consumption: `<record each resource as the attempt template's Required-resource consumption field defines; do not infer understanding or application from a read trace>`
- Reference-application outcomes: `<for each required engineering reference, record exactly one: “observed in candidate” (the claimed application is visible in the diff; cite it), “claimed, not visible” (no application is visible; cite the claim and inspect the diff, and only a concrete violation of the reference is a finding), or “not applicable accepted” (the stated reason is sound). This is evidence mapping, not a line-by-line checklist>`
- Memory and index: `<consulted, saved, unavailable, or not useful with a reason; name the tool (Engram or Codegraph). Required when the brief says a tool was available>`
- Checks run and observed results:

## Spec

- Verdict: pass, fail, or inconclusive:
- Findings against the objective and each acceptance criterion:
- Evidence and checks:

## Merge risk

> Grade each dimension as the Merge risk section of `.agents/skills/isswf-pr/references/risk-assessment.md` defines, with one line of evidence from the candidate or, for unchanged parts, from an earlier round; Error detection is `N/A` with a reason when the project has no runtime telemetry. The overall level is the computed one or a higher one with its reason, never a lower one. A `Mechanical floors:` bullet the coordinator wrote above is a minimum for the grades it names.

- Impact: `<low, medium or high: evidence>`
- Verification: `<low, medium or high: evidence>`
- Rollback cost: `<low, medium or high: evidence>`
- Alignment: `<low, medium or high: evidence>`
- Error detection: `<low, medium, high, or N/A: evidence or reason>`
- Overall level: `<low, medium or high: the weighted mean, and the reason for any raise>`

## Aggregate

- Aggregate verdict, copied verbatim from the reviewer's report header:

## Limits and return

- Reviewer limits for this round (self-reported by the reviewer, not observed evidence). Every round records them, including a delta round appended to an existing record; write `None.` when there are none:
  - Unreviewed areas and evidence limits: `<unreviewed areas, evidence not observed, approvals the reviewer cannot give, or None.>`
  - Convergence advice: `<your recommended next step: accept; run a named check; correct the findings listed below; or reconsider the approach when the review-round or correction budget is spent, per .agents/roles/references/review-convergence.md. Leave the finding list to Required corrections or unresolved questions.>`
- Process deviations observed: `<self-reported, not observed evidence. None., or one entry per deviation by any actor, the coordinator's handoff included: a written rule that was not followed, or mechanical data copied by hand that could have been derived.>`
- Required corrections or unresolved questions:
- Return this artifact to the coordinator. Do not edit the candidate or disposition your own findings.
- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: `<decision, reason, evidence and authority, or None.>`
- Finding resolutions, recorded afterwards by the coordinator: `<one entry per finding, as "<ID> <resolution>: <reason>", separated by "; " or as nested bullets; resolution is fixed, wrong, known-limit, not-material or dismissed; a deferral to a tracked job is known-limit naming the job>`
- A changed candidate requires a new review identifying its exact base and candidate.

## Frictions

Optional. One block per friction; leave the section empty or write `None.`

- What cost effort:
- Evidence:
- Suggested fix:
