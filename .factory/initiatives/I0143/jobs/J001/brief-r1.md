# Job brief

## Identity and authorization

- Job ID and brief revision: I0143 J001, r1
- Source issue or request: `.factory/initiatives/I0143/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-29 and the answer "Si" in Before the start.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0143-j001-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: the probe of the coordinator already gave the diagnosis and the shape of the test. The coordinator also owns the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0143-J001-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: a test builds many equivalent forms of known commands and checks that the command guard gives each the same verdict, and the guard sees a command behind `time` where it did not.
- Why this work is needed: the tests of the guard hold only the forms that somebody thought of. This is also the pilot that decides whether the factory offers the method to other projects (J002).
- Operator sees or pays: yes: the guard refuses `sudo time npx x` and `time -p npx x`, and the checks take a few seconds more. The operator accepted both.
- Size: M
- Job kind: ordinary
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-command-core.mjs:22`: `PASSTHROUGH_KEYWORDS` drops `time` only as the first word; `stripPrefixes` in the same file drops the wrapper prefixes and does not know `time`; `segmentsOf` calls both, and `checkCommand` reads its segments.
  - Consumers: every guard that reads `segment.command`, through `tokenize` and `checkCommand`: branch, plan commit, records push, verification, publication and integration guards, and the locked installs. They gain the commands behind `time` too.
  - Direct callers of `stripPrefixes`: `tools/isswf-gate-tamper-core.mjs:152`, which tests `time` apart because the function does not know it, and `tools/isswf-integration-gate-core.mjs:201`, the reader of `gh` commands.
  - Tests: `tests/isswf-command-guard.mjs`, and the guard tests that the job tier selects for that file.
  - Texts that list the prefixes: `docs/en/guards.md` and `docs/es/guards.md`, "Shell command guard"; `CHANGELOG.md`.
  - A new test is registered in `tools/check-quality.mjs`, `.github/workflows/quality.yml`, `.factory/verification.json` and `tooling/quality/test-budgets.json`.
- Included paths or behavior: the files above and the new `tests/isswf-command-guard-properties.mjs`.
- Explicit exclusions: forms that the guard does not read today because their text is quoted or runs in another shell, which are `"$(npx x)"`, backticks, `bash -c`, `eval` and `pwsh -Command`; other wrappers, such as `stdbuf` and `setsid`; a backslash inside a word. The report lists them for the operator. No new dependency.
- Other projects: the guard works by command text and applies in any project that uses isSWF; `tests/isswf-foreign-projects.mjs` stays green.
- Acceptance criteria:
  1. Each generated command is a valid command built by layers: a known command, how its words are written, a prefix, and what surrounds it. A form of a refused command is refused by the same rule and the same form of an allowed command is allowed.
  2. The seed is fixed and can be changed from the command line. A failure prints the seed, the known command and the literal generated command.
  3. The test fails when a rule or the reading of a layer is broken on purpose, shown with at least three faults.
  4. `sudo time npx x`, `env A=1 time npx x`, `time -p npx x` and `/usr/bin/time -v -o t.txt npx x` are refused as `npx x` is, `time ls` stays allowed, and the literal commands are ordinary tests.
  5. The attempt reports the defects, the false alarms, the time of the test and the cost of writing it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard-properties.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/verification-ci-coverage.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: about 2000 lines of literal cases for the guard, and no generated case.
  - Build: no package change; `tools/isswf-command-core.mjs` is already packaged.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none found for a seeded generator.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing literal cases of criterion 4 before the correction.
- Methodology considered:
  - isswf-writing: not selected: one sentence in a guide and one entry of the changelog.
  - isswf-interview: not selected: see Before the start
  - researcher: not selected: the probe answered the open facts.
  - planner: not selected: one module and one test.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel or repeated operations.
  - verification principles: selected: the evidence is a new kind of test, and its faults on purpose show that it detects something.
  - isswf-debug: not selected: the cause is read in the code.
  - isswf-tdd: selected: criterion 4 is a cheap case that fails before the change.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the guard enforces a process rule and not an access boundary.
  - isswf-performance: not selected: the time of the test is only reported.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/verification-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the job changes a guard.
- Criteria: Spec: the acceptance above, and whether the expected verdict of the test comes from the contract and not from the implementation. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 1f9cddaa0194e028e691b9948ca3c570d1791867
- Referenced input paths: `.factory/initiatives/I0143/plan.md`
- Grounding or prior evidence: the paths above were read at the base, and the probe ran against it.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: none.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0143-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the correction, the generated test, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0143-j001-a001`, integrated into `initiative/I0143`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: the job merges into the initiative branch after a passing review. The pull request to `main` waits for the operator, who sees the result of the pilot first.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
