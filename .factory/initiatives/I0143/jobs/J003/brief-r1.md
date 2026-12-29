# Job brief

## Identity and authorization

- Job ID and brief revision: I0143 J003, r1
- Source issue or request: `.factory/initiatives/I0143/plan.md`, J003 and proposal P1.
- Trusted authorization reference: the plan Decisions 2026-12-29, the answer "Si" that accepts P1.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0143-j003-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: a list of flags in one function that the coordinator already read. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0143-J003-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: a long flag with a separate value after a prefix, as in `sudo --user me npx x`, no longer hides the command from the guards.
- Why this work is needed: `stripPrefixes` knows the short flags that take a value and not their long forms, so it takes the value as the command.
- Operator sees or pays: yes: the guard refuses those forms. The operator accepted it.
- Size: S
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-command-core.mjs`: `stripPrefixes` holds the flags with a value of `nice`, `xargs`, `time`, `sudo` and `env`, and `timeoutOperands`, below it, those of `timeout`.
  - Consumers: every guard that reads `segment.command`, and the direct callers in `tools/isswf-gate-tamper-core.mjs` and `tools/isswf-integration-gate-core.mjs`, which only gain commands.
  - `timeout /t N` is a sleep of Windows and not this prefix; it stays as it is.
  - Tests: `tests/isswf-command-guard.mjs` and `tests/isswf-command-guard-properties.mjs`. Texts: `docs/en/guards.md` and `docs/es/guards.md`, "Shell command guard", which list the prefixes; `CHANGELOG.md`.
- Included paths or behavior: the files above.
- Explicit exclusions: clusters of short flags such as `-vo t.txt`; the text that `env --split-string` runs; prefixes that the guard does not know. No new dependency.
- Other projects: the guard works by command text and applies in any project that uses isSWF; `tests/isswf-foreign-projects.mjs` stays green.
- Acceptance criteria:
  1. After `sudo`, `env`, `xargs`, `nice` and `timeout`, a long flag that takes a separate value does not hide the command: `sudo --user me npx x`, `env --unset X npx x`, `xargs --max-args 1 npx x`, `nice --adjustment 5 npx x` and `timeout --signal TERM 60 npx x` are refused as `npx x` is.
  2. A long flag without a separate value, such as `sudo --login`, `xargs --replace` or `xargs --max-lines`, takes only itself, and an allowed command behind any of these forms stays allowed.
  3. The generated test writes these prefixes too.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard-properties.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: literal and generated cases of the guard.
  - Build: no package change; `tools/isswf-command-core.mjs` is already packaged.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing literal cases of criterion 1 before the correction.
- Methodology considered:
  - isswf-writing: not selected: one sentence in a guide and one entry of the changelog.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the installed tools answered which flags take a value.
  - planner: not selected: one function.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel or repeated operations.
  - verification principles: not selected: the literal and generated cases cover the acceptance.
  - isswf-debug: not selected: the cause is read in the code.
  - isswf-tdd: selected: criterion 1 is a cheap case that fails before the change.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the guard enforces a process rule and not an access boundary.
  - isswf-performance: not selected: the time of the test is only reported.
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
- Target codebase base (full Git SHA): af1c422abae9c9fd25137eb5f8d39192d311d268
- Referenced input paths: `.factory/initiatives/I0143/plan.md`
- Grounding or prior evidence: each long flag was run once with a separate value and `true` as the command on this machine for `xargs`, `env`, `nice` and `timeout`; those of `sudo` come from its help. The paths were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0143-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the correction, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0143-j003-a001`, integrated into `initiative/I0143`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The pull request to `main` waits for the operator, who sees the result of the pilot first.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
