# Assess integration risk

Assess the consequences of integrating the exact change, not the author's confidence or the diff size. Scale detail to plausible failures; a few concrete sentences can cover a bounded change. Inspect relevant behavior and consumers before claiming a restricted impact.

## Required content

Cover these dimensions in prose or a compact table. State why a dimension is not applicable rather than leaving a material gap.

| Dimension | Required reasoning |
| --- | --- |
| Affected parties and scope | Name affected users, consumers, components, data, or operational procedures, including relevant indirect effects. |
| Plausible failure and conditions | Explain what could fail and under what conditions, rather than listing generic hazards. |
| Impact | Describe the consequence and its extent, including security, privacy, data integrity, compatibility, availability, or cost when relevant. |
| Likelihood and uncertainty | Explain what evidence supports the estimate and what remains unknown. Avoid invented probabilities or numerical scores; the numbers of [Merge risk](#merge-risk) only combine graded judgments. |
| Mitigation and evidence | Name controls and checks that address the failure. Separate verified controls from proposed or untested mitigations. |
| Detection and recovery | Explain how the failure would be noticed and corrected. Distinguish reverting code from undoing data changes, messages, permissions, published artifacts, or other effects. State recovery limits and whether rollback was tested. |
| Residual risk | Name remaining exposure, missing evidence, and necessary follow-up despite mitigation. |

## Classification

Use the project's required vocabulary if it has one, while retaining this reasoning. Otherwise choose:

- **Low:** impact is bounded and relevant evidence supports sufficient controls for the identified failures.
- **Medium:** a meaningful regression or shared impact remains plausible and requires specific reviewer or operational attention.
- **High:** plausible failures have serious consequences, such as significant data loss, sensitive-data exposure, or major disruption. Name the conditions and remaining exposure even if likelihood is uncertain.
- **Undetermined:** essential information is missing and no defensible classification can yet be made. Name the missing evidence and the smallest useful next check.

State uncertainty separately from the level. Known potentially severe consequences must remain visible; uncertainty is not grounds to hide them behind an undetermined label. Do not average unrelated risks into a lower overall label; in [Merge risk](#merge-risk) the computed level is a floor that the reviewer may raise. Explain the material risk that drives the overall assessment.

Passing tests, a small diff, a documentation-only label, or reversible code alone do not justify low risk. Documentation can change commands, permissions, or operator decisions. Assess those effects when present.

## Merge risk

The independent reviewer of an isSWF job records this rubric in the review record's `## Merge risk` section in every round. It condenses the reasoning above into one level; it does not replace that reasoning or any gate.

Every round grades the whole job, from the brief's base to the candidate, because the merge risk gate reads only the last review. In a delta round:

- Grade the delta from its own evidence, and use the earlier rounds' records for the parts that did not change.
- Keep a mechanical floor that an earlier round states while its cause remains in the job, even when this round's `Mechanical floors:` line does not repeat it.
- When an earlier record that you need was not supplied, name it as a limit.

Grade each dimension `low`, `medium` or `high` by the risk that merging the whole job at the exact candidate adds, and give one line of evidence for the grade, from the candidate or, for unchanged parts, from an earlier round:

| Dimension | Weight | Evidence for the grade |
| --- | --- | --- |
| Impact | 2 | Who and what a defect in the change would reach: the consumers, data, permissions or operator decisions affected, and how widely. |
| Verification | 2 | How well the observed checks exercise the changed behavior and its boundaries: `low` when focused tests or runs cover them, `high` when the behavior is unexercised or the evidence is missing. |
| Rollback cost | 1.5 | What undoing the change costs: `low` for a code-only revert, `high` when data, published artifacts, messages or permissions must also be undone. |
| Alignment | 1 | How closely the candidate matches its brief and the project's conventions: `low` within the accepted scope, `high` for unrequested behavior or an unannounced contract change. |
| Error detection | 1 | How quickly the project's runtime telemetry would show a failure after the merge. Write `N/A` with a reason when the project has no runtime telemetry; the dimension is then left out of the mean. |

The grades are the reviewer's judgment; the numbers only combine them. Count `low` as 1, `medium` as 2 and `high` as 3, and take the weighted mean over the graded dimensions: the sum of weight times grade, divided by the sum of their weights. A mean below 1.5 is `low`, below 2.25 is `medium`, and from 2.25 it is `high`. For example, Impact `medium`, Verification `low`, Rollback cost `low`, Alignment `low` and Error detection `N/A` give (2 × 2 + 2 × 1 + 1.5 × 1 + 1 × 1) / 6.5 ≈ 1.31, which is `low`.

The computed level is a floor. State it as `Overall level:`; raise it with a stated reason when one dimension carries a material risk that the mean dilutes, and never lower it. `isswf-review-prepare` also states mechanical floors, computed from the candidate's changed paths, test changes and recorded checks, in the handoff and the record; the level and the dimensions they name are never graded below them. The level has no `undetermined` value: grade missing evidence as `high` Verification and name it.

## Evidence and integration boundaries

Missing required checks or review remain explicit blockers under project rules. This assessment can recommend a targeted check or mitigation, but cannot waive an existing gate or certify acceptance. A high-risk candidate can have a useful description without being approved for integration.

Reassess affected risks when the base, candidate, scope, evidence, or relevant deployment assumptions change. Keep assessment and evidence tied to the inspected identity. A static source inspection is not proof of live rollback, provider behavior, or successful deployment.
