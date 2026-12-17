# Job brief

## Identity and authorization

- Job ID and brief revision: I0104 J014, r3
- Source issue or request: `.factory/initiatives/I0103/plan.md`, Proposals, first item (J008 V001, record feedback); accepted by the operator 2026-12-16.
- Trusted authorization reference: operator 2026-12-17 in conversation, J014 decision "Acotar el objetivo (Recomendado)": keep deny-all and state the available tools in the launch prompt.
- Request mode: started.
- Repository and permitted side effects (after start): `iseoane/isSWF`; worker: edits and commits on branch `i0104-j014` in its worktree only; no package installs, no live model dispatches. Coordinator: up to six live Claude probes by the coordinator; merge into `initiative/I0104` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `claude` selection (Sonnet medium) through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0104-J014-r3
- Memory and index: Engram project `isswf`; Codegraph optional.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-e2e, isswf-security, isswf-handoff.

## Objective

- Observable outcome: A Claude reviewer, researcher or planner launched by `isswf dispatch` is told in its launch prompt which tools it has (its profile tools, plus the bound evidence tools of a bound reviewer) and that every other tool, including Bash, PowerShell, Agent and the edit tools, is denied, so it does not spend a turn on a denied tool; the existing deny-all and permission policy stay in force; worker launches and Pi launches are unchanged. Removing the tools from the model's list is out of scope: the pinned acpx 0.26.0 and claude-agent-acp 0.117.1 offer no supported route (A001).
- Why this work is needed: `.factory/initiatives/I0103/plan.md`, Proposals, first item (J008 V001, record feedback).
- Objective (plan): Claude read-only launches expose only the tools of their profile.
- Size: M.

## Scope and acceptance

- Included: tools/isswf-dispatch-core.mjs, tests/isswf-dispatch.mjs, tests/e2e/isswf-dispatch-live.mjs, `.agents/hosts/claude-code.md`, en/es operations guide.
- Explicit exclusions: other I0104 jobs; a new acpx version or a patch of the installed packages; the tools each profile declares.
- Acceptance criteria:
  1. The observable outcome above. Tests without a model call cover the launch prompt of the three roles (bound and unbound reviewer) and the unchanged worker launch.
  2. A live Claude probe per read-only launch shape (bound reviewer, unbound reviewer, researcher or planner) asks for a read-only shell command inside the checkout and the saved stream shows that no shell tool ran; the handoff and evidence reads still work. The coordinator runs the probes.
  3. Linux and Windows path forms covered by tests where paths are involved; Claude and Pi hosts considered.
  4. `node tooling/quality/check-docs.mjs` and `git diff --check` pass; job-tier verify passes.
- Reading map (lines at the target base; confirm them before editing):
  - `tools/isswf-dispatch-core.mjs:420-434`: `READ_ONLY_MECHANISMS`; Claude gets only `--deny-all` and `mode=default`.
  - `tools/isswf-dispatch-core.mjs:318-328`: `readProfile` parses `tools`; only the Pi mechanism uses it (line 335).
  - `tools/isswf-dispatch-core.mjs:167-196`: `handoffReadOptions` already passes `--allowed-tools` with Read rules.
  - `tests/isswf-dispatch.mjs:1117-1128`: the Claude read-only test.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, the live probes, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: the host guide and en/es guides describe the boundary.
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: facts come from the target code and the pinned packages.
  - design principles: selected: the launch contract changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: selected: the boundary needs evidence beyond existing tests.
  - isswf-debug: not selected: the cause is known from the source.
  - isswf-tdd: selected: the launch arguments have a cheap test seam.
  - isswf-e2e: selected: the live delegation suite gains the shell probes.
  - isswf-security: selected: the job narrows what a read-only role can run.
  - isswf-performance: not selected: no budget or slowness.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: reviews use isswf-review-prepare handoffs.
- Required engineering references: `.agents/roles/references/comments.md`, `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/roles/references/verification-principles.md`, `.agents/roles/references/tdd.md`.

## Independent review

- Required: yes.
- Criteria: Spec: acceptance above; Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), handoff from `isswf-review-prepare` with a dedicated `--out`; delta rounds with `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4b0d686cc51e075f8128fa613d9ef18061a9c698
- Referenced input paths: `.factory/initiatives/I0104/plan.md`, `.factory/initiatives/I0103/plan.md`.
- Pending decisions: None.
- Note: Technical question to settle first, before any implementation. In the pinned acpx 0.26.0, `--allowed-tools` fills `allowedTools` only, and the Claude adapter 0.117.1 keeps its full tool preset unless it receives `tools`, so adding names there does not remove Bash (source reading). The adapter also accepts `tools` and `disallowedTools`, and acpx carries `disallowedTools` internally, but `acpx --help` lists no flag for either. Find a supported way to pass one of them. If there is none, stop and report; do not patch the packages.

## Dependencies and ownership

- Dependencies: integrated on `initiative/I0104` at the base.
- Exclusive writable checkout or worktree: created with `tools/isswf-worktree.mjs prepare` at start.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `claude` selection: `sonnet` medium.
- Delivery destination: `initiative/I0104`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, four review rounds, three correction cycles; up to six live Claude probes by the coordinator.
- Commit policy: commits on the branch; the coordinator merges.
- Integration decision: covered by the I0104 start once review passes and the job-tier stamp is on the head, unless the review rates the risk HIGH or uncertain; this is boundary code, so ask the operator then.
