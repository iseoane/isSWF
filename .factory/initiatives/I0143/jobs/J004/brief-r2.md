# Job brief

## Identity and authorization

- Job ID and brief revision: I0143 J004, r2. It adds the list of checks that r1 lacked by mistake; the scope and the acceptance are the same
- Source issue or request: `.factory/initiatives/I0143/plan.md`, J004 and proposal P2.
- Trusted authorization reference: the plan Decisions 2026-12-29, the answer "Si" that accepts only `"$(...)"` and `bash -c` of P2.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0143-j004-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: the coordinator already tried the change in a disposable copy. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0143-J004-r2
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: the command guard refuses a command that runs inside `"$(...)"` or in the text of `bash -c`, as it refuses the same command alone.
- Why this work is needed: the guard hides quoted text, because it usually only mentions a command. These two forms run it.
- Operator sees or pays: yes: the guard refuses those forms. The operator accepted it.
- Size: M
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-command-core.mjs`: `checkCommand` (line 881) judges the segments of a command; `scan` and `quoteEnd` already report the text of each `"$(...)"` through `onSubstitution`; `readQuoted` already lets a caller see quoted text; `pinnedInstallPrefixes` (line 788) finds the installs whose manifest `checkPinnedInstallInputs` compares.
  - `tools/isswf-locked-installs-core.mjs`: `guardShellCommand` (line 148) allows a refused install when each segment that installs is a declared one. It sees only the outer segments, so without a change a nested install would pass.
  - `tools/isswf-memory-use-core.mjs` uses the same two options for its own purpose and does not change.
  - Consumers of `guardShellCommand` and `guardCommand`: the Claude hook and the Pi extension, in every project. The guards of branches, records, publication and integration read `tokenize` or their own reader and do not change.
  - Tests: `tests/isswf-command-guard.mjs`, `tests/isswf-command-guard-properties.mjs` and the declared installs in `tests/isswf-foreign-projects.mjs` or beside them. Texts: "Shell command guard" and its limits in `docs/en/guards.md` and `docs/es/guards.md`, `CHANGELOG.md` and `tooling/quality/stale-statements.json`.
- Included paths or behavior: the files above.
- Explicit exclusions: backticks, `eval`, `pwsh -Command`, `cmd /c` with a quoted text, `node -e`, `stdbuf`, `setsid`, a heredoc that a shell reads, and text sent to another machine or container. The other guards. No new dependency.
- Other projects: the guard works by command text and applies in any project that uses isSWF; `tests/isswf-foreign-projects.mjs` stays green.
- Acceptance criteria:
  1. `echo "$(npx x)"` and `bash -c "npx x"` are refused as `npx x` is, also with `sh`, `zsh` and `dash`, with flags such as `-lc`, behind the prefixes the guard knows, and one inside the other.
  2. A text that only mentions a refused command stays allowed: a commit message, also one written with a heredoc inside `"$(cat <<'EOF' ...)"`, a search for the text, and an argument of `bash script.sh`.
  3. The exception for declared installs does not allow a nested install, and a nested pinned delegation install has its manifest checked.
  4. Many levels of nesting do not make the guard slow: 40 levels take less than a second.
  5. The generated test writes both forms.
  6. The guide says what is read and what is not, in both languages.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard-properties.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/isswf-memory-use.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: literal and generated cases of the guard.
  - Build: no package change; `tools/isswf-command-core.mjs` is already packaged.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing literal cases of criteria 1 and 3 before the change.
- Methodology considered:
  - isswf-writing: not selected: a few sentences in a guide and one entry of the changelog.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the behavior of the shells is known and was tried in a disposable copy.
  - planner: not selected: two small functions.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel or repeated operations.
  - verification principles: not selected: the literal and generated cases cover the acceptance.
  - isswf-debug: not selected: the cause is read in the code.
  - isswf-tdd: selected: criteria 1 and 3 are cheap cases that fail before the change.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the guard enforces a process rule and not an access boundary.
  - isswf-performance: not selected: criterion 4 is a plain bound inside a test.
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
- Target codebase base (full Git SHA): 7327844f6f7d53cd001f55179ada330b3f72ad5e
- Referenced input paths: `.factory/initiatives/I0143/plan.md`
- Grounding or prior evidence: a disposable copy with the change was compared with the guard before it over 48084 distinct commands of the local sessions. Six verdicts changed, all from allowed to refused, and each one was a real breach of a written rule (five waiting loops and one CI wait). No false alarm. The time for all of them went from 2.6 to 5.2 s. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0143-j004-a001`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the correction, the generated forms, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0143-j004-a001`, integrated into `initiative/I0143`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The pull request to `main` waits for the operator, who sees the result of the pilot first.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
