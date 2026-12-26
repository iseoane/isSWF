# Describe the PR

Use a concise title that names the actual change and follows the project's title conventions. The body is a briefing for a reviewer who can inspect the diff, not a file-by-file inventory or execution log.

Use this default structure when the project does not prescribe another template:

```markdown
## Why the change

Explain the problem and observable outcome.

## Change outline

Describe the main behavior or responsibility changes, included scope, and material exclusions. Use a small visual only when useful.

## Special things to note

Name reviewer warnings, compatibility constraints, migrations, rollout order, or important deliberate omissions. Omit this section when empty.

## Risk assessment

Give the classification and reasoning required by the risk assessment reference, including affected scope, plausible failure, impact, likelihood or uncertainty, mitigations and evidence, detection and recovery limits, and residual risk.

## Testing

Name checks actually run and their results, with provenance and relevant limits. State material failed, missing, unavailable, or stale checks. If none ran, say so and explain the verification gap.
```

Risk assessment and testing content are mandatory in every PR description. Under another template, map this content into its existing sections rather than adding empty duplicate headings. Do not drop uncertainty to make the body look complete.

Keep ordinary descriptions short without imposing a fixed line count or deleting essential warnings. Link lengthy supporting evidence when it is retained, accessible to reviewers, and safe to share. Keep material blockers and risk conclusions visible in the body.

Distinguish before-and-after observations from expected behavior and illustrative sketches. Use screenshots for an actual visual result only when available and relevant. When the project's `<state>/visual-surfaces.json` names a surface the change matches, link the before and after captures the attempt's `Visual captures:` field records; when it records none, state under the testing content that the captures of that surface are missing evidence, never omit the gap. A project without that file, or with `"surfaces": []`, follows the sentence before. Never invent a failure, capture, test run, metric, URL, or reviewer verdict to fill the format.

## What to look at yourself

The pull request of an isSWF initiative, or of a job that has its own, starts its body with a `## What to look at yourself` section for the operator. Use at most four short lines, in the language the operator uses with the coordinator when the project sets no other language for pull requests:

- **Hardest to undo:** the change that costs most to reverse if it is wrong, and why. Take it from the reviews' `Rollback cost` and `Impact` grades.
- **How it was checked:** what was run or observed for that change.
- **Not checked:** the limits and unrun checks that remain, from the attempts and reviews.
- **Decided without you:** the choices the coordinator or a worker made that the operator has not seen, from the plan's `Coordinator` decisions and the attempts' deviations.

Write `none` for a point with nothing to say, and link the record behind a line when the reader can open it. The lines guide the operator's attention: they are not evidence, a review or acceptance, and the risk assessment and testing content stay complete below them. Send the operator the same lines when the pull request opens. Do not wait for an answer when the current grant already covers the merge.

## Limits to state

State pending independent review or acceptance when relevant under project rules. Keep exact candidate and base available in the description or linked evidence as the project requires. A local snapshot is not a published PR head; disclose differences or block publication until reconciled.

A pull request opened while an initiative is open and not from that initiative's branch states why in a line `Outside initiative: <reason>` of the body, written as literal quoted text in the command or in a file the command names by a literal quoted path. What the gate does without the line depends on the project's mode; see `docs/en/integration.md`, "Integration gate".
