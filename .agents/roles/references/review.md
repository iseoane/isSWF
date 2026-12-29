# Review guidance

Use these two axes for every review. Project standards and the accepted brief take precedence over generic engineering preferences.

## Required methodology

Before reviewing, consume the canonical [isswf-review skill](../../skills/isswf-review/SKILL.md), this guide, [review convergence](review-convergence.md) and brief/project-required methodology. Read identified sources or trusted full canonical contents; a role summary or a link is not the procedure. Preserve document checkpoints; never substitute latest material for a required pin.

| Required procedure coverage | Completion condition |
| --- | --- |
| Consumed from identified sources or supplied in full | Continue the scoped review; this alone does not establish a passing verdict. |
| Any required procedure skipped, unreadable or not supplied | Review is incomplete. Mark Standards as inconclusive unless a demonstrated violation already fails it; preserve supported findings on either axis. The aggregate cannot pass. |
| Only an optional reference, tool or check is unavailable | Its absence does not invalidate otherwise sufficient scoped evidence. Name a concrete uncovered risk before escalating. |

When a resource's [trigger table](../../skills/isswf-coordinator/SKILL.md#optional-methodology-triggers) entry clearly applies but the brief neither selects nor declines it, record a minor Standards finding. It is not a blocker and does not make the resource mandatory.

Limited budget or access does not waive required methodology or authorize another actor. Report the missing resource and stop the affected review; do not attach the omission as a harmless limitation to a complete pass. State which required resources were actually consumed, whether read or supplied in full, and which remain missing. Do not infer content loading from a configured skill name or invocation alone, or demand a transcript of every internal action.

## Choose sufficient verification

Before dispatch, the coordinator records the review mode, concrete risks, checks and stopping condition in the existing brief. Choose the least costly mode that covers the acceptance criteria and affected behavior:

- **Mechanical:** deterministic preservation or transformation, such as unchanged-content moves, generated indexes or link replacements. Verify exact scope, bytes/hashes, modes, references and relevant checks. Inspect the transformation procedure separately if it adds logic; a mechanical result does not make new code automatically safe. Large file counts alone do not require semantic rereading of unchanged payloads.
- **Empirical:** executable behavior, closed only when each acceptance criterion is observed by tests or journeys on the exact candidate, each relevant test failed under an executed negative control, and the coordinator checked the criterion-to-assertion map. Otherwise use semantic review.
- **Semantic:** product decisions, trust boundaries, permissions (a change to how a grant, guard or permission line is recognized is at least MEDIUM risk: review it independently before the pull request and test look-alike text that must not grant, including text inside every free-form part of the pattern), shared contracts, migrations, methodology text, or claims that execution cannot establish. Review the affected sources and consumers, using relevant tests as evidence. Select depth by the concrete risk, not a default exhaustive audit.
- **Combined:** judge the changed procedure or contract semantically and verify its output mechanically or empirically. Keep those conclusions distinct.

Mechanical or empirical verification may close a covered change without a model call when neither the concrete risk nor an explicit requirement mandates independent judgment; `isswf-flow` decides it from the brief's `## Flow` block. If independence is required, use an independent check or reviewer, not implementer checks. Grants, mandatory project checks and publication gates still apply. A weaker mode cannot be chosen merely to bypass a failed required check or adverse finding.

A reviewer first assesses whether the chosen mode covers the risk. Escalation names the uncovered criterion or plausible failure, why existing evidence cannot detect it, and the smallest additional check needed. An unavailable optional tool, inability to personally rerun a sufficient check, or missing future CI is not by itself a source-review blocker. Keep future delivery gates pending separately.

For each changed candidate, compare its delta with the exact prior candidate and identify which criteria, checks, and judgments that delta affects. Run affected checks and obtain affected independent judgment when the changed risk requires it or an explicit requirement mandates independence. Do not repeat checks or request a fresh model review merely because the candidate identity changed: reuse prior evidence only for scope shown unchanged and sufficiently applicable, with its candidate identity, provenance, and limits recorded. New evidence must identify the changed candidate. Preserve prior adverse or inconclusive verdicts; do not erase or relabel them as passing because a later delta is mechanical. Record a new decision for the delta and retain the prior result.

Stop when the scoped criteria are covered and required checks pass. Record limitations outside that scope without turning them into new acceptance criteria. A genuine uncovered risk or changed acceptance requires an explicit revised scope; it does not justify identical model retries.

## Candidate identity

Identify a committed candidate by its commit SHA. A review may run before commit. Identify an uncommitted candidate by the base commit SHA and a snapshot digest. The retained package contains the exact binary, full-index diff against that base and the exact content bytes of every untracked file. Build a NUL-delimited digest record from the base SHA, the SHA-256 of the diff bytes, then each included path sorted by path bytes with its file mode and SHA-256 of its content. The snapshot ID is the SHA-256 of that record. Preserve the package and manifest so another context can verify the ID and reconstruct the same candidate. Never substitute a branch name, current worktree, or later diff for the identified snapshot.

## Examine behavior and tests first

After confirming the objective, candidate and review mode, read the applicable acceptance criteria and relevant tests before the implementation. Map each changed behavior to the observable result and failure path the tests protect. A test that would still pass if every function under test returned nothing protects no behavior; report it as a test gap. For documentation or deterministic transformations, use the relevant contract and preservation checks instead of inventing a test requirement.

Trace affected consumers and exercised assertions. A changed required test not executed on the exact candidate needs sufficient CI/coordinator evidence or inconclusive verification. When the handoff includes a checks block (`kind: isswf.review-checks`), compare its `candidateSha` with the bound or supplied candidate: a different SHA is reported as "checks not bound to candidate" and gives no check evidence; a matching block counts as coordinator-observed checks, so do not record an "observed build missing" limit for the commands it lists. A nonzero exit, timeout or `error` in the block is a failed check. `cleanAfterChecks: false` means a check changed the checkout; record it as a limit on the block's evidence. Optional gaps alone do not block; required `BLOCKED` is not a pass and stays nonzero.

When you have the bound `search` tool, use it before you guess a path or leave a claim unchecked: search the name to find the file that defines or uses it, and a replaced text or name to find where it is still used. Search one precise name at a time and read only the files that matter. A result that says `not shown` or `more lines` is not complete: narrow it with a `path` or a longer text. State that you could not search only when you do not have the tool or the result stays cut.

When the handoff names a consumers list (`consumers:` line, `envelope.consumers`), it holds the callers and tests, outside the diff, of the symbols the candidate changes; `source` says whether Codegraph or a Git search found them and `truncated` names every cut. Assess each listed caller and test against the changed behavior: a caller the change breaks or a test it leaves stale is a defect even though neither file is in the diff. Read the listed files at the candidate through the bound `content` tool, or the matching lines in the consumers file when unbound; an absent or truncated list is not proof that no other consumer exists. `unnamed` names changed code files where nothing was searched for at least one line, because the list could not tell the declared name: read their diff, take the changed names yourself and search for their users, or state that limit.

When the handoff has a `binary-files` line, `envelope.binaryFiles` lists the binary files the candidate changes, with status, size and blob; the diff names them without their contents. Assess whether each belongs to the change, whether its size is reasonable and whether the references to an added or deleted one still agree. Record that you did not see the contents as a limit when acceptance depends on them. A text file in the list is marked as binary by the project's Git attributes: read it at the candidate, or at the base when deleted, because the diff does not show its lines; when unbound, record those lines as not reviewed under Limits. `count` above the number of listed files means the list was cut.

### Follow the change, not its description

Make each check whose condition the change meets. A comment, a test name, a passing suite or the author's record does not replace it.

- **What it no longer accepts:** when the change replaces or narrows a pattern, condition, parser or message, list the forms that the base accepted or stated and follow each through the candidate. A lost form that real input can have and the objective keeps is a defect, even if every new test passes.
- **One traced input:** before you report that a form is handled, follow one concrete value of it through the candidate's code and state the result. If you cannot, report that form as not verified.
- **Steps to the end:** when the change gives or runs a sequence of steps, such as a remedy or a procedure, follow it from the state in which it is used. After a step that fails, suppose it corrected and go on: a later one can fail too.

### Targeted detection experiments

When a material test gap is uncertain and a cheap experiment can distinguish it, propose one plausible behavioral fault, the focused command expected to detect it, and the relevant assertion. Choose a fault tied to the changed contract, rather than arbitrary edits selected to make a test fail. This is not a mandatory stage.

Run the experiment only when authorized and supported, in a disposable copy reconstructed from the retained candidate. Keep the reviewed candidate and its package read-only. Record the original candidate identity, exact injected change, baseline and mutated command results, and the unchanged candidate check. A surviving mutation is a coverage finding only if it changes behavior required by the contract; equivalent mutations and setup failures do not prove a test defect. Distinguish that coverage gap from an actual defect in the unmodified candidate.

A text-only reviewer cannot execute this experiment. Assess supplied pinned observations, or recommend the smallest missing check to the coordinator. Existing read-only probes do not authorize mutation. Missing optional experiment access alone is not a blocker; missing evidence necessary for the selected review scope leaves the affected axis inconclusive.

## Standards

Assess whether the change fits the project's engineering standards and its local context, from the relevant standards and sources rather than a generic checklist. Reuse [code quality guidance](code-quality.md), [comment guidance](comments.md), and [verification principles](verification-principles.md); do not restate their full rubrics.

### Selected-method evidence

When the brief selects a method, assess its application under **Standards**, separately from **Spec**. The brief must state proportionate evidence requirements grounded in that method's canonical skill; skill selection or reading alone does not prove application. For selected TDD, verify the retained test-only RED commit and following GREEN commit using the recorded command at each exact commit. Confirm RED is the expected behavioral assertion, not syntax/setup failure; verify GREEN passes. Manual procedure: in a disposable checkout of each full commit SHA, run the recorded command unchanged from the repository root, and capture the exit status plus the expected assertion/error. Do not alter the candidate or run the RED command against a later working tree as a substitute. If execution is unavailable, record “not re-run” and identify the actual CI/coordinator observation relied upon; do not claim personal verification. When an honest RED was declared impossible, assess the reason and consequence without treating disclosure as a waiver. For selected property tests, answer the questions under [Review](property-tests.md#review).

For sensitivity or mutation results used as substitute evidence for missing RED, check them against the attempt template's `Retained substitute evidence` field and record the result in the review template's `Retained substitute evidence assessment` field. Attribute supplied observations honestly; assess the substitution against the brief without calling it retrospective red-first proof.

For each required engineering reference only, compare the author's concrete application map with the exact diff and source. Record one outcome (**observed in candidate**, **claimed, not visible** or **not applicable accepted**) in the review template's `Reference-application outcomes` field, which defines each value. Do not require entries for optional references.

When trace access is available, distinguish consumption verified from a host trace (for example, Pi session record or Claude `claude -p` stream-json) from the author's self-report, as the attempt template's `Required-resource consumption` field defines. Record only resource → observed/self-reported; do not retain transcripts. If trace is absent or unavailable, self-reported consumption remains a legitimate outcome. Attribute supplied evidence to its observer, command/action and result, exact candidate or attempt provenance where applicable. Assess any disclosed deviation against the accepted requirement and its stated consequence; disclosure is not a waiver and does not retrospectively satisfy evidence requirements. If required evidence is missing and no deviation is declared, do not silently pass: report a supported finding or mark the affected Standards assessment inconclusive, explaining what evidence is missing. Preserve adverse evidence. Do not impose evidence for unselected methods, universal TDD or mandatory E2E.

For code changes, use these technical dimensions within Standards when they apply to the diff and its risks:

- **Correctness:** check that the behavior matches its contract, including relevant edge cases and failure paths.
- **Readability:** check whether names, control flow, and local structure make the changed behavior clear.
- **Architecture:** inspect the resulting module and affected consumers, not only the added lines. Check ownership, module boundaries, reuse, and the concepts, branches or layers needed to follow the behavior. Distinguish reduced complexity from merely relocated complexity. File size and branch growth are investigation signals, not automatic blockers or fixed line limits. When a change demonstrably worsens structure, name the concrete impact and the smallest remedy that removes unnecessary moving parts while preserving the contract. Do not prescribe a larger redesign without evidence.
- **Security:** inspect trust boundaries, permissions, sensitive data, and external effects when the change touches them. Assess dependency security only when dependencies change.
- **Performance:** investigate a plausible regression or stated performance goal with a relevant probe.

Choose evidence and checks that can detect plausible defects in the changed behavior. For tests, look for sufficient assertions of observable results. When independent judgment is required, do not certify the author's own change or conflate the implementer's close check with independent review.

### Changed dependencies

When a manifest, lockfile or dependency policy changes, locate the owning installation boundary and review the exact direct and transitive changes together. Read the affected release notes or migration guidance; a patch version is not proof of unchanged behavior. Check compatibility with actual consumers, licence constraints, provenance and maintenance signals, security advisory reachability, and introduced or changed lifecycle scripts when relevant. Separate verified facts from unavailable external information. Keep independent dependency groups distinguishable so a regression can be attributed and reversed; related updates need not be split mechanically.

Use the project's pinned package manager and existing authorized checks. Review scripts before executing them; an ordinary install or audit with network access is not implicitly authorized by review. Report the applicable lockfile, changelog, checks and limitations. Unchanged dependencies do not trigger a general dependency audit. Missing information becomes a blocker only when it is necessary to resolve a concrete material risk.

## Spec

Assess whether the candidate meets the accepted product objective and each applicable acceptance criterion. Compare the delivered user-visible result with the brief. Passing tests or sound code alone does not establish product fit. Treat a new product choice as a question for the coordinator, not a reviewer decision.

When the handoff carries a `visual-surfaces` line, open the before and after captures the attempt's `Visual captures:` field names and assess under Spec whether the visible result matches the brief. A `visual-surfaces-without-captures` line means the candidate changes a recorded visual surface without that evidence: report it as a Spec finding. Spec passes on the visible result without captures only when the attempt's `not applicable` reason shows, from the diff, that nothing visible changed.

When the brief carries a start recipe, assess under Spec whether the attempt shows the application started at the candidate and the changed behavior observed. A missing run, or one at another commit whose code differs, is missing evidence; a reported failed start is a failed check. Do not start the application yourself.

## Risk-based probes

Choose probes based on changed behavior, affected users, and plausible impact.

- For data, permissions, secrets, or external input, examine access boundaries, privacy, validation, and data-loss paths.
- For shared contracts, concurrency, or integration, trace affected consumers, compatibility, ownership, and relevant invariants.
- For UI behavior, inspect the real user result and relevant accessibility behavior.
- For performance, measure only when the objective or risk calls for it. State conditions and limits; do not infer a regression or improvement without evidence.
- For structural or documentation changes, check whether the result remains maintainable and whether affected docs and terms match the behavior.

Use safe checks named by the brief or already documented by the project. A failed or unavailable check is a limitation, not a pass. Do not add a broad test or tool requirement without a risk-based reason.

## Findings and outcome

Each finding names the exact path and line range, the concrete condition and supporting evidence, its impact, confidence, and a recommended action. Distinguish observed facts from inferences. Use functional severities `blocking`, `suggestion`, or `information`.

Order findings by material impact, with correctness and security failures before structural regressions and optional polish. Prefer a few well-supported findings to speculative volume. Group comments that share one cause and remedy. Confidence is the strength of the evidence, not a substitute for impact; an unconfirmed suspicion calls for a discriminating check, not an asserted defect. Keep stylistic preferences optional unless a project standard makes them required.

A blocker needs a demonstrated violation of the accepted objective, project standard, or material user or system risk. Do not block on taste or style without a relevant standard or concrete impact. Keep suggestions and information separate from blockers. An instruction, guide or message that the change makes false is an `introduced` finding, even outside the diff: `blocking` when a reader who follows it in normal use takes a wrong action, omits a required one or is refused, and a `suggestion` when the reader still does the right thing. For each finding, state how likely its condition is in real use, not only whether it can occur. When a finding needs an extremely unlikely condition and its impact is low, recommend `not-material` with that likelihood rather than a correction, and do not mark it blocking. A finding that only requests a test names the concrete mistake the test would catch. It is `blocking` only when it covers a stated acceptance criterion or a project-declared mandatory evidence class (security, paths, data writes, external actions); otherwise it is a `suggestion`, even under a project rule that every finding is fixed. A duplicated test, or one that an equivalent refactor would break, is a Standards finding. The coordinator decides whether to correct, dismiss with a reason, record a known limit, or ask the operator under the [finding resolutions](review-convergence.md#finding-resolutions) rule, and records each finding's resolution in the review record as `<ID> <fixed|wrong|known-limit|not-material|dismissed>: <reason>` (a deferral to a tracked job is `known-limit` naming the job); `node <factory-root>/tools/isswf-record-check.mjs --project <abs> --base <PR base> --file <review record>` enforces this on records new relative to the base; it records known limits in the job's plan evidence or brief so they stay visible. A test suggestion declined with a reason is not open debt.

Report no findings explicitly only after completing both axes with sufficient evidence. Report an axis as inconclusive when inputs, checks or evidence necessary for the selected scope are unavailable or stale; a demonstrated violation fails the affected axis. A failed required tool or incomplete required review never means clean. Optional unrun checks and explicitly separate future delivery gates remain limitations, not automatic reasons to make a supported source-review axis inconclusive. The aggregate fails if either axis fails. It is inconclusive if neither axis fails and at least one is inconclusive. It passes only when both axes pass.

In every round, including a delta round, fill the record's `## Merge risk` section as the [merge risk rubric](../../skills/isswf-pr/references/risk-assessment.md#merge-risk) defines: grade the whole job from the brief's base, not only the delta, give each dimension evidence from the candidate or, for unchanged parts, from an earlier round, never from the author's claims, and state `Overall level:`. The level informs the merge decision; it does not change the Standards, Spec or aggregate verdicts. A new review record without a `low`, `medium` or `high` level is refused by the record check (`merge-risk-level-unfilled`). The handoff and the record's `Mechanical floors:` line state the minimum that the changed paths, the test changes and the recorded checks fix; a level or grade below it is refused (`merge-risk-below-floor`).
