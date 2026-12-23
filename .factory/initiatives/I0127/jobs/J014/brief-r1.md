# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J014, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J014.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Corrections of the full audit", in which the operator approves this job and its changes to guard and integration code.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j014-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0127-J014-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the guards see each command of a shell call as the shell does, know the usual ways to install a package, and protect the base branch of a project whose default branch is not `main`.
- Why this work is needed: The full audit (J011, A001) found commands that pass the guards without being judged (A-F1, A-F4, A-F7), a base branch that nothing protects in a project on `master` (C-F1), and checks for weakened tests and sensitive paths that a user's Git configuration or a file in the root avoids (A-F2, A-F3). Two home-path cases of the external finding 8 remain (B-F6, B-F7). The operator wrote "Apruebo!!" to the three correction jobs, including the changes to guards.
- Size: M, eight corrections in the guard cores, the largest in the shared tokenizer
- Indicative time: about 70 minutes, a guide and not a limit. Source: J001 and J005 of this initiative, which changed the same guards.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-command-core.mjs`: `wordsOnly` masks heredocs and quoted text with regular expressions before `lex` reads comments, so an apostrophe in a comment, an escaped quote inside double quotes, a here-string (`<<<`) and a shift inside `$(( ))` make it swallow the next command. `tokenize` serves the branch, integration gate, plan commit, records push, publication and verification guards, `isswf-locked-installs-core.mjs` and `isswf-shell-guard.mjs`, for Bash and for PowerShell. `HEREDOC` and `QUOTED` are exported.
  - `tools/isswf-command-core.mjs:480-537` (`INSTALLERS`, `acquires`): the list of commands that acquire packages. `tests/isswf-command-guard.mjs` holds the accepted and refused cases.
  - `tools/isswf-records-push-guard-core.mjs:10,50` (`parsePush`): `--tags` anywhere makes the push unread. `tools/isswf-integration-gate-core.mjs:346` uses the same parser.
  - `tools/isswf-base-branch.mjs`: without `isswf.baseBranch` every reader takes `main`. The guards that read it: records push, integration gate, plan commit and locked installs.
  - `tools/isswf-gate-tamper-changes.mjs:27`: `git diff -U0` runs with the user's external diff tool, text conversion and color. Search the other places that parse a patch or a diff's text in `tools/`; each has the same risk.
  - `tools/isswf-person-paths-core.mjs:63` (`globRegex`): `**/` needs at least one directory. Consumers: gate tamper, dispatch guard, flow, risk floor and visual surfaces.
  - `tools/isswf-home-path-core.mjs` (`findHomePaths`) and `tools/isswf-record-check-core.mjs:1196`, where a plan skips the home-path check.
  - Hosts: `hooks/register.tsx` for Claude Code and the Pi extensions share the cores, which have no Node imports.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: each guard has its test file; none has these command forms.
  - Build: no packaged file is added, unless a new shared module needs the package list.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: masking and `lex` read quotes, comments and heredocs in two passes; one pass is the correction.
- Included paths or behavior:
  1. The tokenizer reads quotes, escapes, comments, heredocs, here-strings and arithmetic in one pass, in the order the shell does. A `#` starts a comment only at the start of a word. What it accepts today stays accepted: a commit message or a heredoc body that only mentions a command, a quoted path with spaces or parentheses, and PowerShell forms, where a backslash and a backtick do not mean what they mean in Bash. When a form is ambiguous between the two shells, the following command is judged and not hidden.
  2. The command guard refuses the usual commands that download packages or run one just downloaded, in each package manager it already names. At least: `composer require` and `update`, `bundle add` and `update`, `cargo add`, `yarn global add`, `yarn workspace <w> add`, `yarn up`, `upgrade` and `create`, `pnpm update`, `up` and `create`, `bun update` and `create`, `uv pip sync`, `poetry update`, `gem update`, `dotnet tool install`, a `pip` with a version in its name, `go run <package>@<version>`, and the npm aliases `ic`, `clean-install`, `install-test` and `it`. The npm aliases of `ci` keep the locked exception. Commands that only read, build, test or run what is installed stay free, also `mvn` and `gradle` builds, which the guide names as a known limit.
  3. `git push <remote> <branch> --tags` is judged by its refspecs. `--tags` without a refspec, a delete and a mass push keep today's rule.
  4. Without `isswf.baseBranch`, when the remote has no `main` and its `HEAD` (`refs/remotes/<remote>/HEAD`) names another branch, the guards take that branch as the base. A configured key always wins, and a remote with `main` keeps it. When neither is known the guards do what they do today, and the guide says so. The commands of J013 name the key in their refusals; this job does not change them.
  5. Each command that reads the text of a diff runs with no external diff, no text conversion and no color, whatever the user's configuration.
  6. `**/` in a glob also matches zero directories: `**/Dockerfile` matches `Dockerfile` and `**/migrations/**` matches `migrations/1.sql`. The visual surfaces guide states the same rule.
  7. The home-path search finds a person's path after an accepted one on the same line, as in `/home/runner/work=/home/<name>/x`. A plan is refused for a home path only on a line that its version at the base does not hold, so old plans can still be edited.
  8. The guides in both languages say the new behavior, with the changed statements in `tooling/quality/stale-statements.json`, and `CHANGELOG.md` has entries under "Unreleased" for what a user of a release notices.
- Explicit exclusions: integration, flow, CI state and verify tools (J013), the first-use guides and the setup skill (J015), a full shell parser (expansions, aliases, functions and scripts that a command runs), the session folder that the command guard judges (A-F5), the acpx configuration reason (A-F6), `REVIEW.md` and the release procedure.
- Acceptance criteria:
  1. For each hiding form (an apostrophe in a comment, an escaped quote, a here-string, a shift) a refused command after it is refused, in Bash form, by the command guard and by one Git guard. The accepted cases of the existing tests stay accepted, and at least one PowerShell command with a path that ends in a backslash inside quotes is read correctly.
  2. Each install command of the scope is refused and names the project's allowed alternative; for each manager at least one harmless command (such as `cargo build`, `composer validate`, `go run ./cmd`, `bundle exec`, `yarn workspace w test`) passes.
  3. `git push origin feat/x --tags` reaches the integration gate, and `git push origin main --tags` the records push guard.
  4. In a clone whose remote has `master` and no `main`, with no key set, a code push to `master` is refused, and so is a records push without the grant. With a `main` on the remote, or with the key set, nothing changes.
  5. With an external diff tool, with `color.ui always` and with a `textconv` attribute, a weakened test gives the same flags as without them.
  6. The two glob cases match, and a file in a deeper folder still matches.
  7. The two home-path cases are refused, and a plan with an old home path on an unchanged line is accepted.
  8. In a project without isSWF every guard stays silent for these commands, shown by a test. The cases hold in a project that is not this repository, for Claude Code and for Pi.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-records-push-guard.mjs .`
  - `node tests/isswf-branch-guard.mjs .`
  - `node tests/isswf-plan-commit-guard.mjs .`
  - `node tests/isswf-plan-commit-guard-parity.mjs .`
  - `node tests/isswf-verification-guard.mjs .`
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/isswf-person-paths.mjs .`
  - `node tests/isswf-record-check.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair for the tokenizer, one for the install commands, one for the push and the base branch, and one for the diff options with the glob.
  - isswf-security: for each guard, the forms that still pass, stated in the attempt and in the guide when a user can meet them.
  - isswf-writing: the guides say each new rule once.
- Methodology considered:
  - isswf-writing: selected: the job changes the guards guide
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: each guard core is a pure function with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: selected: the guards are a trust boundary for what an agent runs
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pairs above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the tokenizer in one pass.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review tries its own command forms against the tokenizer, looks for a legitimate command that is now refused and for one that is still hidden, for a guard that acts in a project without isSWF, and for differences between Claude Code and Pi. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the four pairs and the existing guard tests; the review adds its own forms. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 24d6b102261c3468c67b09d9eba7f62cb93d49c8
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J011, whose A001 holds the reproductions. It runs beside J013, which changes other files; both add entries to `CHANGELOG.md` and `tooling/quality/stale-statements.json`.
- Exclusive writable checkout or worktree: `i0127-j014-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J014/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j014-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 4 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
