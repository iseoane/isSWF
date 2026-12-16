# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J018, r1
- Source issue or request: operator, 2026-12-16, after PR #69 was opened by mistake during I0104: one pull request per initiative, and "Si pero lo quiero ya! Para asegurarnos que no la liamos más (recuerda que las guards afectan si el repo usa isswf)".
- Trusted authorization reference: that operator instruction and the I0104 start, both recorded in the I0104 plan Decisions.
- Request mode: started.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0104-j018` in its worktree only; no package installs, no live model dispatches, no push, no pull request. Coordinator: merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on Claude Sonnet medium through `node tools/isswf-dispatch.mjs --agent claude`.
- Coordinator-assigned ID; do not reuse it: I0104-J018-r1
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-security, isswf-writing, isswf-handoff.

## Objective

- Observable outcome: While an initiative is open, `gh pr create` from a branch that is not an `initiative/<ID>` branch is refused, unless the pull request text has a line `Outside initiative: <reason>`; the message names the open initiative and both ways forward. A repository that does not use isSWF is never affected, and the project's `Integration gate` mode decides between nothing (`off`), a note (`observe`) and a refusal (`enforce`).
- Why this work is needed: `integration.md` already says that an initiative opens one pull request. The coordinator had read it and still opened PR #69, because the gate checks only the stamp.
- Objective (plan): A pull request outside the open initiative must say why.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-integration-gate-core.mjs, its callers only if they must pass something new, tests/isswf-integration-gate.mjs, tests/isswf-integration-gate-config.mjs, tests/isswf-integration-gate-pi.mjs, tests/support/integration-gate-fixture.mjs, .factory/verification.json if a new test needs a row; the gate section and table row of the en/es guides (`operations.md`, `reference.md`), `.agents/skills/isswf-coordinator/references/integration.md`, and the pull request text guidance (`.agents/roles/references/delivery.md` or the isswf-pr skill, whichever owns it).
- Explicit exclusions: other I0104 jobs; deciding whether a stated reason is true; pull requests made through `gh api` or the web (name this as a known limit); any change to stamps, coverage or pushes.
- Acceptance criteria:
  1. An initiative is open when `<remote>/initiative/<ID>` exists as a remote-tracking branch and its plan on `<remote>/<base>` uses the initiative-branch flow and has a job that is not `completed`. A merged or closed initiative whose branch was never deleted is not open (this repository has `origin/initiative/I0103`). A `per-job-pr` plan, a missing plan and a plan that does not parse do not count as open.
  2. With no open initiative, the result is the same as today. With one, `gh pr create` from an `initiative/<ID>` branch is the same as today.
  3. With one open and any other head (named by `--head` or `-H`, a fork head, or the current branch), the command needs a line `Outside initiative: <reason>` with a non-empty reason in its body: `--body`, `--body=`, `-b`, or the file of `--body-file` or `-F`, read relative to the command's directory. Without it, or when the body cannot be read from the command, `enforce` refuses and `observe` adds a note. The message names each open initiative, its branch and the line to add.
  4. A declared pull request still needs its stamp: the two checks add up, and one message reports both.
  5. A repository with neither `.isswf/` nor `.factory/` is never checked, in any mode. Both state directories work. `off` skips the check. `--repo` or `-R` naming another repository than the remote is not checked by this rule.
  6. A git fault lets the command run, as the rest of the gate does.
  7. Claude and Pi give the same answer, shown through the existing host tests. Linux and Windows path forms are covered where a path is read.
  8. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-integration-gate-core.mjs:44-53`: `ghPrCreate` reads the head only.
  - `tools/isswf-integration-gate-core.mjs:56-91`: `integrationsIn`; a fork head and the base branch give no refs.
  - `tools/isswf-integration-gate-core.mjs:94-115`: `readSetup` already returns `off` for a repository without isSWF; reuse it.
  - `tools/isswf-integration-gate-core.mjs:169-208`: `checkIntegrationGate`; it skips an entry without refs before it reads the mode, so a fork head needs care.
  - `tools/isswf-plan-core.mjs:79-94` `planIntegration` and `106` `parsePlan`: reuse them; that file has no Node imports either. J010 changes it in parallel, so do not edit it.
- Keep the module free of Node imports. Read the plan from `<remote>/<base>`, never from the branch under review.
- Checks and expected evidence: `node tests/isswf-integration-gate.mjs .`, `node tests/isswf-integration-gate-config.mjs .`, `node tests/isswf-integration-gate-pi.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, with the wall-clock time of each. The coordinator runs the job tier.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: en/es guides and agent instructions change.
  - isswf-interview: not selected: the operator settled the design in the conversation.
  - researcher: not selected: facts come from the target code.
  - design principles: selected: a guard contract changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: the guard must refuse and must not refuse too much.
  - isswf-debug: not selected: no defect to diagnose.
  - isswf-tdd: selected: a cheap behavioral test seam exists.
  - isswf-e2e: not selected: internal guard; the host tests cover both hosts.
  - isswf-security: selected: a command guard changes; it must fail open and stay out of other repositories.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` low), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 67d464370e2538ff0fea234967cc83f31e54c4a7
- Referenced input paths: `.factory/initiatives/I0104/plan.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None. It runs in parallel with J010, with no shared file.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` Claude `sonnet`, `medium`; `isswf-reviewer` Pi `openai-codex/gpt-6.2-sol`, `low`.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain.
