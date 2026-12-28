# Job brief

## Identity and authorization

- Job ID and brief revision: I0142 J004, r1
- Source issue or request: `.factory/initiatives/I0142/plan.md`, J004 and proposal P2.
- Trusted authorization reference: the plan Decisions 2026-12-28, P2 and P3, "A".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0142-j004-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline. The change is a few lines of one reader, and the coordinator already diagnosed it. The coordinator also owns the Windows run in CI, the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0142-J004-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: on Windows the guards see a `gh pr create` or `gh pr merge` that PowerShell runs after a backslash that Bash would take as an escape, as in `cd "C:\my repo\"; gh pr create` and `mkdir C:\tmp\; gh pr create`.
- Why this work is needed: the reader of `gh` commands assumes Bash. P1, the corrections of its review and P2 are forms of that one cause, so this job corrects the cause.
- Operator sees or pays: yes: on Windows a `gh pr create` that passed without the check is now checked. The operator chose it.
- Size: M, a small change, but of a guard and of how it reads commands.
- Job kind: hard
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-integration-gate-core.mjs`: `ghCommands` and `substitutionEnd`, the reader; `ghPullRequests`, `ghCreates` and `integrationsIn`, which pass the platform on; `checkIntegrationGate`, which already knows the host platform.
  - `tools/isswf-shell-guard.mjs`: `publicationDeny`, which calls `ghPullRequests`. `hooks/register.tsx` already gives the platform to `checkIntegrationGate` and needs no change.
  - The pattern to follow: `readings` and `tokenize` in `tools/isswf-command-core.mjs`, which read an ambiguous command as Bash and as PowerShell. A probe over the forms of P2 shows that they already find the `git push`.
  - The tool name of the host does not decide the shell: `tools/isswf-codex-guard-hook.mjs` always gets `Bash` and `tools/isswf-opencode-guard-hook.mjs` only the command.
  - Tests: `tests/isswf-integration-gate-config.mjs`, `tests/isswf-command-guard.mjs`. Text: `docs/en/guards.md` and `docs/en/integration.md` with their mirrors, where they say how a command is read, and `CHANGELOG.md`.
- Included paths or behavior: the files above.
- Explicit exclusions: the reader of `git` commands; a command that both readings see with another directory, which keeps the one of Bash; PowerShell here-strings; `pwsh` on Linux.
- Other projects: the guards apply in every project with isSWF on Windows; nothing depends on this repository.
- Acceptance criteria:
  1. On `win32`, `gh pr create` and `gh pr merge` are found after `cd "C:\my repo\"`, with that directory, and after `mkdir C:\tmp\`, followed by `;`, `&&`, `|` or a new line.
  2. A command that both readings see counts once, as Bash reads it: `--body "say \"hi\""` keeps its body, and `find . -exec ls {} \; && gh pr create` is one command.
  3. The integration gate checks the first form in the directory of the `cd`, and a dispatched worker is refused it on Windows in a checkout that uses isSWF.
  4. A relative path with a backslash stays unresolved. The cases of J002 keep their result with and without `win32`.
  5. Without `win32` no result changes, and on `win32` nothing that was seen before is lost, over random commands.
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
  - Tests: criteria 1, 2 and 4 and the gate of criterion 3 have cases that run on any platform, because the reader works on text and takes the platform; the worker case runs in the Windows CI.
  - Build: no package change.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the two readers stay separate; one scanner of `gh` commands serves both shells.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing cases before the change.
- Methodology considered:
  - isswf-writing: not selected: a sentence of a guide changes.
  - isswf-interview: not selected: the operator decided P2 and no question is open.
  - researcher: not selected: the cause is known and was reproduced.
  - planner: not selected: one small change.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: nothing is retried or migrated.
  - verification principles: not selected: the cases and the Windows run are in the acceptance.
  - isswf-debug: not selected: the diagnosis is done; a probe compared both readers over the forms of P2.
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
- Target codebase base (full Git SHA): 81dfc104f7cf0e48525b0b8a812a68827767c77f
- Referenced input paths: `.factory/initiatives/I0142/plan.md`
- Grounding or prior evidence: the paths above were read at the base, which is the initiative branch with J001 to J003 and the merge of `main`. A prototype outside the repository was compared with the base over 600,000 random commands before this brief.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0142-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the change, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0142-j004-a001`, integrated into `initiative/I0142`. The coordinator also pushes the candidate to a `ci/` branch to run it on Windows.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 3 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
