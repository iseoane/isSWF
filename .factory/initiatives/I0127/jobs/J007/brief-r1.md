# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J007, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J007.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j007-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J007-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a new record that holds the path of somebody's home directory is refused with a portable form to use, the tools that write records produce that form, and the panes and usage reports still find the run a record names.
- Why this work is needed: Records are published with the repository, and about 2,000 lines of them show the home path of the operator. The tools write it themselves: the `Run:` line of a dispatched attempt or review holds the absolute record directory. The same happens in any project that uses isSWF. This is finding 8 of the audit, for new records only, because old ones are historical evidence.
- Size: M, one check, the writers of records and every reader of a run directory on two hosts
- Indicative time: about 35 minutes, a guide and not a limit. Source: J001 and J002 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-record-check-core.mjs` `checkRecord` (pure, no Node built-ins, because the Claude plugin imports it) knows `newRecord`. `tools/isswf-record-check.mjs` sets it from `--base`, `tools/isswf-plan-commit-guard-core.mjs` from HEAD, and `tools/isswf-record-guard-core.mjs` reports after a write without knowing it.
  - Writers: `tools/isswf-record-new.mjs:438` and `tools/isswf-review-prepare.mjs:887` build `dispatch id=<id> dir=<record directory>`, `tools/isswf-dispatch-core.mjs:1564` prints the same line for the worker to copy, and `review-from` and `record` copy the reviewer's report into the record.
  - Readers: `parseRunLine` in `tools/isswf-snapshot-core.mjs:176`, `resolveDispatchUsage` in `tools/isswf-run-usage-core.mjs:645` through `attemptUsages`, called by `tools/isswf-snapshot.mjs`, `tools/isswf-record-check.mjs`, `tools/isswf-initiatives-pi-extension.mjs` and `hooks/register.tsx`, which gets the home directory from `findHomes` and has no Node built-ins.
  - `RUN_MESSAGE` in `tools/isswf-record-check-core.mjs` and `docs/durable-work.md`, "Record the launch identity", ask for an absolute directory. `.factory/templates/attempt.md` and `review.md` list the record rules.
  - Guides: `docs/en/operations.md` (record check and record tools) and its Spanish mirror. J005 changes other sections of the same page at the same time, so keep the edits small.
  - Tests: `tests/isswf-record-check.mjs`, `tests/isswf-record-new*.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-plan-commit-guard-records.mjs`, `tests/isswf-dispatch*.mjs`, the snapshot and run usage tests, and `hooks/register.test.tsx`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: no test covers a home path in a record or a run directory that starts with `~`.
  - Build: the package allowlist names each tool file, if the job adds one.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: three writers and several readers need the conversion; one module holds both directions.
- Included paths or behavior:
  1. The record check refuses, in a brief, attempt or review that is new against the base, an absolute path inside a user's home directory: `/home/<name>`, `/Users/<name>` and `<drive>:\Users\<name>`, with either slash on Windows and also under `/mnt/<drive>/Users`. The violation has its own code, gives the line and names the portable form. It does not depend on the machine where it runs.
  2. It does not refuse a placeholder such as `/home/<user>`, a URL whose path contains `/home/`, or the accounts of GitHub runners, which appear in quoted CI output.
  3. The portable form is `~/` with forward slashes for a path in the home directory of the person who runs the tool. A path inside the project is written relative to it. A path outside any home directory, such as `/tmp/x`, stays absolute.
  4. The writers above produce that form on Linux, macOS and Windows. A reviewer's report that quotes home paths is copied with them in the portable form and without any other change.
  5. Every reader resolves `dir=~/...` against the home directory, and still resolves the absolute directories of existing records.
  6. An existing record is neither changed nor refused, also when a later commit edits it. A plan is not a new record, so it is not covered; the guide says it.
  7. The templates, `docs/durable-work.md` and the guides in both languages state the rule and the form. If an old statement becomes false, add it to `tooling/quality/stale-statements.json`.
- Explicit exclusions: existing records, the text of task files and of dispatch prompts, the `result.json` and `run.json` of a run, absolute paths outside a home directory, other personal data, and a rewrite of the operations guide.
- Acceptance criteria:
  1. For each home form, a new attempt, review and brief that holds it is refused with the code, the line and the portable form. The near cases of the second scope item pass. The same text in a record that exists at the base passes.
  2. The commit guard gives the same answer in a project of another kind with `.isswf/`, and a repository without isSWF is not affected.
  3. The `Run:` line of `isswf-record-new create` and `complete`, of `isswf-review-prepare record` and of the dispatch prompt has no home path when the record directory is in the home directory. The Windows form is tested with injected paths.
  4. Usage and run state resolve from `dir=~/...` and from an absolute directory in the snapshot, in both panes and in the record check.
  5. A record that the tools write passes the record check without an edit by hand.
  6. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-record-check.mjs .`
  - `node tests/isswf-record-guard.mjs .`
  - `node tests/isswf-record-new.mjs .`
  - `node tests/isswf-record-new-create.mjs .`
  - `node tests/isswf-record-new-complete.mjs .`
  - `node tests/isswf-record-new-review.mjs .`
  - `node tests/isswf-record-templates.mjs .`
  - `node tests/isswf-plan-commit-guard-records.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-writing: the guides stay readable for people, and the refusal says what to write instead.
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-record-check.mjs .` for the refusal. The writers and readers may have their own pair; if they do not, the attempt says why.
- Methodology considered:
  - isswf-writing: selected: the job changes a refusal, two templates and guides in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: the recorded run directory gets a second form that several writers and readers share
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the record check is a pure function with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: the one module that converts in both directions. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a reader that does not resolve the new form, for a writer that still writes the old one, for an ordinary record that is refused by mistake, and for a rule that works only on this machine or in this repository. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: unit cases for the rule and the conversion, and cases for each writer and reader; the review reads the wording. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5d35631b3bebf0549c1a3466fb2c24d913c65bf1
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J004, integrated into `initiative/I0127`. It runs in parallel with J005 and J006 (Decisions 2026-12-23).
- Exclusive writable checkout or worktree: `i0127-j007-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J007/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j007-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
