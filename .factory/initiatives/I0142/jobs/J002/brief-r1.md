# Job brief

## Identity and authorization

- Job ID and brief revision: I0142 J002, r1
- Source issue or request: `.factory/initiatives/I0142/plan.md`, J002 and proposal P1.
- Trusted authorization reference: the plan Decisions 2026-12-28, P1, "A".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0142-j002-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline. The change is a few lines of one reader, and the coordinator already diagnosed it. The coordinator also owns the Windows run in CI, the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0142-J002-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: on Windows, `cd C:\repo` without quotes before `gh pr create` or `gh pr merge` gives the guards the directory, as `cd "C:\repo"` does.
- Why this work is needed: PowerShell accepts that path. Today the integration gate skips that `gh pr create`, and a worker that is in another repository is refused.
- Operator sees or pays: yes: a `gh pr create` that passed without the check on Windows is now checked. The operator chose it.
- Size: M, a small change, but of a guard and of how it reads Windows paths.
- Job kind: hard
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-integration-gate-core.mjs:54` (`DYNAMIC`), `:179` (`literalDir`), `:183` (`cdTarget`) and `:235` (`ghCommands`): outside quotes the reader adds the mark to every backslash and the character after it, so `cdTarget` returns `null`.
  - Consumers of the directory: `integrationsIn` in the same file, which skips an entry without a directory, and `publicationDeny` in `tools/isswf-shell-guard.mjs:83`, which takes the assigned checkout in its place. `hooks/register.tsx:26` uses the gate in Claude Code.
  - The reader for `git push`, `tokenize` in `tools/isswf-command-core.mjs:449`, keeps the backslash and needs no change. `targetDir` in `tools/isswf-branch-guard-core.mjs:81` already accepts such a path.
  - Tests: `tests/isswf-integration-gate-config.mjs` for the gate and `tests/isswf-command-guard.mjs` for the worker rule, where J001 put the path between quotes because of this gap.
  - Text: `docs/en/guards.md:94` and `docs/en/integration.md:9`, with their mirrors, say which directories count. `CHANGELOG.md`.
- Included paths or behavior: the files above.
- Explicit exclusions: a relative path with a backslash (`cd sub\repo`) and a network path (`\\server\share`), which stay unresolved as today, because without a drive letter Bash and PowerShell can read them as different directories; the reader of `git` commands; the body and the options of `gh pr create`, where a backslash stays unresolved.
- Other projects: the guards apply in every project with isSWF on Windows; nothing depends on this repository.
- Acceptance criteria:
  1. After `cd C:\repo`, `Set-Location C:\repo` or `pushd C:\repo` without quotes, `gh pr create` and `gh pr merge` have the directory `C:\repo`, with one or several folders, with a backslash at the end, and with letters after a backslash that Bash could take as an escape.
  2. The integration gate reports such a `gh pr create` as it does the quoted form.
  3. A dispatched worker is allowed `gh pr create` in another repository in that form, and is refused it in a checkout that uses isSWF.
  4. The directory stays unresolved with a backslash in a path without a drive letter, with an escaped space or symbol, and with a variable, a pattern or a substitution anywhere in the word.
  5. On Linux, the result of a command without a drive letter does not change.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-integration-gate-config.mjs .`
  - `node tests/isswf-integration-gate.mjs .`
  - `node tests/isswf-integration-gate-pi.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1, 2, 4 and 5 have cases that run on any platform, because the reader works on text; criterion 3 needs a Windows directory and runs in the Windows CI.
  - Build: no package change.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the two readers stay separate; joining them is not needed for this outcome.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing cases before the change.
- Methodology considered:
  - isswf-writing: not selected: a sentence of a guide changes.
  - isswf-interview: not selected: the operator decided P1 and no question is open.
  - researcher: not selected: the cause is known and was reproduced.
  - planner: not selected: one small change.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: nothing is retried or migrated.
  - verification principles: not selected: the cases and the Windows run are in the acceptance.
  - isswf-debug: not selected: the diagnosis is done; a probe compared both readers over 13 paths.
  - isswf-tdd: selected: the reader is a pure function with a cheap seam.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the guards enforce a process rule and not an authority, and no access changes.
  - isswf-performance: not selected: no time is at stake.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the job changes a guard.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 8e5b26f6f991f73d8a541827c22ddb4f16e8403f
- Referenced input paths: `.factory/initiatives/I0142/plan.md`
- Grounding or prior evidence: the paths above were read at the base. That commit is the initiative branch with J001 and the merge of `main` that brought this brief; this line and the base were corrected after the start, because the review preparation reads a bare SHA. Nothing of the scope changed.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0142-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the change, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0142-j002-a001`, integrated into `initiative/I0142`. The coordinator also pushes the candidate to a `ci/` branch to run it on Windows.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 3 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
