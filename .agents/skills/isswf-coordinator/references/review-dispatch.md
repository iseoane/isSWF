# Dispatch and consume a review

Read this reference from the [coordinator skill](../SKILL.md) before dispatching or consuming a review, when the operator asks for a direct change outside a job, at an initiative close, at an explicit operator session close or when the operator asks for a retrospective, and again on a changed candidate. The rules that apply in every stage stay in the skill.

## Review selection and retrospective

- Before dispatching review, apply [review convergence](../../../roles/references/review-convergence.md): supply the review round, prior review IDs and the target `REVIEW.md` or its absence, ask the operator when the round or correction budget is spent with a blocker, and record finding resolutions, then run `node <factory-root>/tools/isswf-record-check.mjs --project <abs> --base <PR base> --file <review record>`; the vocabulary is enforced only for a record that the base does not hold, so name the PR base when the review is already committed.

- Then apply [proportionate selection](../../../roles/references/review.md#choose-sufficient-verification): mechanical, empirical, semantic, or combined.

- Before selecting semantic or combined review, always record in the brief whether existing or planned tests or `isswf-e2e` journeys cover the acceptance criteria and, when they do not, why not. Record the risk, checks, and stopping condition in the existing brief.

- Sufficient mechanical verification does not require a model call by default.

- Close a criterion empirically, without a model call, only when the brief or job evidence records both an executed negative control for each relevant test and a criterion-to-assertion map, and no concrete risk requires independent judgment; a missing item sends that criterion to semantic review (the remaining rules are in review.md).

- Preserve explicit independence, security, and publication requirements.
- Use [isswf-review](../../isswf-review/SKILL.md) to prepare or perform scoped Standards/Spec assessment. Preserve the independence and supported-dispatch requirements below; a skill invocation does not create an independent reviewer.
- Use [isswf-retrospective](../../isswf-retrospective/SKILL.md) at an explicit operator session close or when the operator asks for one. At initiative close it is only proposed in one line and runs after the operator accepts (see the skill's Initiative start rule); an `isswf-researcher` analyzes it and the coordinator adopts or rejects its proposals ([who analyzes](../../../roles/references/retrospective.md#who-analyzes)); a session close may stay coordinator-run with the reason in the record. Keep active work and policy unchanged; a chat ending alone is not session close.

- Use additional review only when a concrete risk or uncertainty warrants it.
- When the operator asks for a direct change outside a job (no brief or review plan), offer an independent review (a `code-only` handoff) before merging and let the operator choose; passing tests and CI do not make that choice.

## Prepare and consume a review

For review, select mechanical, empirical, semantic or combined verification under [review guidance](../../../roles/references/review.md), including its changed-candidate delta rule. Give the reviewer the exact stopped writer's candidate, objective, standards and sufficient source/evidence for the assigned scope. A separate context supplies required independent judgment; the implementer cannot replace it. Inspect the prepared handoff before consuming a call. Return findings to the coordinator for fix, reasoned dismissal or an operator decision. A `blocking` or `suggestion` finding is fixed in a correction round; only a condition outside the job's scope becomes `known-limit`, with a planned job or a `## Proposals` entry ([finding resolutions](../../../roles/references/review-convergence.md#finding-resolutions)). For a changed candidate, identify the affected delta, rerun affected checks and obtain affected independent judgment when risk or an explicit requirement calls for it. Reuse evidence only for demonstrably unchanged applicable scope and retain its provenance and candidate identity; do not demand a fresh model call solely because identity changed. Preserve prior adverse or inconclusive verdicts and record any new decision against the changed candidate.

The prepared handoff replays the attempts' recorded RED and GREEN pairs and lists every brief-named check with its result or reason; on Windows `--replay skip` leaves the replay out and the block says so.

For assigned review, check required methodology coverage before accepting completion, using the [shared completion gate](../../../roles/references/review.md#required-methodology).

Budget the required procedure before dispatch and supply its identified paths or full canonical contents, not only a role summary.

Every dispatched review carries the handoff with the exact base/candidate diff: `isswf dispatch` binds a review whose patch is within the patch limit of the evidence (192,000 bytes), and a review over it is dispatched unbound — its reviewer reads the handoff files instead of the bound evidence tools: the envelope and its diff, plus the review-guide copy, review-checks, consumers list, delta diff, remerge diffs and previous-report copy (the earlier report of a code-only re-review, see the isswf-handoff skill) the envelope names — and the result's `note` names the `diff-output-limit` detail.

On Claude, either launch shape approves the reviewer's Read of exactly those handoff files — one `Read <file>` policy rule per verified handoff file, plus one `Read(<rule>)` allowlist rule per verified handoff file for ranged reads, in the platform's rule form (Windows: `Read(//c/Users/...)`) — and of the factory root's `.agents/` directory (one `.agents/**` allowlist rule, so a project outside the factory root does not block the reviewer's role profile, host guide and skills; nothing else under the root) — while the bound evidence tools are approved only by the within-limits (bound) shape's policy, which also notes the approved reads in its result.

For a delta round, pass `--since <sha>` to the prepare command (an ancestor of the candidate that descends from the base, typically the previous review's candidate): the handoff then also carries the delta diff of that range without record paths, digest-bound in the envelope and named `delta-diff: <path> (since <sha>)` in the prompt lines, so the reviewer's Read allowlist covers it on either Claude launch shape and the round needs no coordinator-made delta file.

Prepare the dispatch with `node <factory-root>/tools/isswf-review-prepare.mjs prepare --project <abs> --initiative <I> --job <J> --brief <path> --checkpoint <sha> --candidate <sha> [--base <sha>] [--since <sha>]` (add `--host pi` for a Pi reviewer or `--host codex` for a Codex reviewer); it expands an unambiguous short SHA for those values, and when `--base` is omitted it uses the candidate of the job's latest review (without one, `--base` is required).

It generates the handoff with [isswf-handoff](../../isswf-handoff/SKILL.md), creates the next review record and prints the prompt lines (brief path, `checkpoint`, `base`, `base-from` when the base was defaulted, `handoff`, `handoff-sha256`, `candidate`, `review-guide`, `delta-diff` when `--since` was given, `review-record`) that go in the dispatch prompt unchanged, and apply the reviewer role's [exact-diff rule](../../../roles/reviewer.md#required-input); on return, reject any complete pass or fail report that does not identify that diff's source and record its consumption and reviewed scope.

On return, check the reported resources actually consumed and available host evidence; do not assume a configured preload supplied content.

Do not accept a complete pass when required procedure was skipped, replace missing independent judgment with your own, or create another call beyond the current grant. Preserve partial findings and identify the missing resource; optional references alone are not mandatory gates. This check does not require a transcript of every internal action.

Ask the reviewer for the template's field shape with bare identity values and a bare aggregate verdict: a bare `Base commit SHA:`, a full candidate SHA with no note (a reproducible snapshot identity that names no SHA is still allowed) and one of `pass`, `fail` or `inconclusive` on the aggregate line.

Write the review record from the reviewer's dispatch result with `node <factory-root>/tools/isswf-review-prepare.mjs record --project <abs> --initiative <I> --job <J> --record <V> --result <record dir>/result.json`: it takes the report from `finalText`, the `Run:` line from the session id and the review time from `startedAt`, and keeps the prepared round and a filled `Finding resolutions` block.

For a report that is not a dispatch result, write the record from it with `node <factory-root>/tools/isswf-record-new.mjs review-from --project <abs> --initiative <I> --job <J> --record <V> --report <file or agent transcript> --run "claude agent=<id>"` instead of copying the report by hand: it adds the `Run:` line and the UTC review time, and refuses a missing template label or a note added to the `Base commit SHA:`, `Candidate commit SHA, or reproducible snapshot identity:` or aggregate verdict line, naming the field (`docs/en/records.md`, "Record creation").

## Proportionate verification

Keep verification proportional: inspect the requested result and relevant checks. The project's documented check rule overrides this default.

Run the full suite at most once, on the final candidate, and only when that rule requires it for the change or when the project has neither a rule nor CI that runs the full suite; if you cannot run it then, report it as not run.

Without a rule, and with CI that runs the full suite, a job runs locally only the focused checks for the changed paths and their consumers and leaves the full suite to CI; report that it was left to CI.

With an approved `verification.json`, run the checks of the `isswf-verify --table` rows the diff touches with `isswf-verify --only <id>`, or `--tier job` when that tier is small; without the file, run the focused tests.

Never report it as left to CI when no CI runs it.

With that file, run `isswf-verify --tier job` on the candidate before preparing the last review round you expect, not after it: a budget, lint or similar fix it forces then lands inside the reviewed range instead of adding an unreviewed commit after the last round; `isswf-review-prepare` warns when the candidate has no stamp.

Do not demand a transcript of every internal model action unless the accepted objective specifically requires it. A successful model response, a tool allowlist or a separate session is not proof of outcome, OS containment, durable recovery or human acceptance.

Use [design principles](../../../roles/references/design-principles.md) when changing responsibilities; do not rebuild a runtime to fill an optional host feature.
