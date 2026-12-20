# Job brief

## Identity and authorization

- Job ID and brief revision: I0119 J001, r1
- Source issue or request: `.factory/initiatives/I0119/plan.md`, J001; retrospective `.factory/retrospectives/2026-12-20-i0117-i0114.md`, proposal R1 (finding F6).
- Trusted authorization reference: the operator's "Ok 119" on 2026-12-20, recorded in the I0119 plan Decisions as the start of I0119 from J001.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0119-j001-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: push of the job branch and integration into `initiative/I0119`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, medium, size S) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0119-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skill `isswf-tdd`.

## Objective

- Observable outcome: a bound Claude reviewer launch can call the three `mcp__isswf_git_evidence__*` tools directly, without first loading them through ToolSearch, and the launch notice stays true.
- Why this work is needed: two bound Claude reviews (I0117 J006 V002, I0114 J003 V003) did not use the bound diff. The coordinator compared their streams with working reviews (`/tmp/J004-c32890d5e7b1.V001.dispatch/stream.ndjson`, `/tmp/J005-e5d0abeab4b8.V001.dispatch/stream.ndjson`): in the working ones the evidence tools were deferred too, and the reviewer called `ToolSearch` with `select:mcp__isswf_git_evidence__...`, which completed. In the failing ones (`/tmp/J006-ff5fd1bad9ad.V002.dispatch/stream.ndjson`, `/tmp/J003-69b3affb4911.V003.dispatch/stream.ndjson`) the reviewer never called `ToolSearch`. It concluded from the launch notice that it was denied. The notice (`tools/isswf-dispatch-core.mjs:761`) lists the available tools and says "Every other tool ... is denied", and it does not name `ToolSearch`. The cause is therefore that the tools load deferred while the notice forbids the only tool that loads them.
- Size: S, reviewer launch configuration and a test.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `tools/isswf-dispatch-core.mjs`, `EVIDENCE_ROUTES['acp-mcp']` (lines 191-207): return `env: { ENABLE_TOOL_SEARCH: 'false' }`, so Claude Code loads the bound evidence tools up front instead of deferring them. The env reaches the child through `childEnv` (line 1456, `...evidenceOptions.env` after the inherited env, so a parent's value cannot override it). Before relying on it, confirm that the pinned Claude Agent SDK reads `ENABLE_TOOL_SEARCH`: the coordinator found the name in `~/.local/share/isswf/acpx/node_modules/@anthropic-ai/claude-agent-sdk/core-*.mjs`. Report the exact place and how a `false` value is read. If it does not disable deferral, stop and report; do not switch to approving `ToolSearch`.
  - Add `ENABLE_TOOL_SEARCH` to the names the launch reserves (`RESERVED_ENV_NAMES`, line 138) only if the existing rule for reserved names fits it (a caller-supplied env must not override the launch's value). Otherwise explain why not.
  - A short code comment beside the route, stating why (deferred tools plus a notice that denies ToolSearch, with the two review IDs).
  - `tests/isswf-dispatch.mjs`: a bound Claude reviewer launch passes `ENABLE_TOOL_SEARCH=false` in the child env, alongside the existing `--mcp-config` assertion (around line 2231). An unbound review (around line 2560) and the Pi route do not set it. RED first.
  - `docs/en/operations.md` and `docs/es/operations.md`: where the Claude reviewer's bound evidence route is described, one sentence saying that the launch turns off deferred tool loading. Find the place with `grep -n "mcp-config\|bound evidence" docs/en/*.md`. Mirror it in Spanish.
- Explicit exclusions:
  - Do not approve or name `ToolSearch` in the policy, the allowlist or the notice. It would widen what a read-only child may load.
  - No change to the notice text, to the Pi route, to researcher or planner launches, or to `git-evidence-mcp.mjs`.
  - No live model dispatch. The next bound Claude review that the coordinator dispatches (this job's own V001) is the live observation.
- Acceptance criteria:
  1. `node tests/isswf-dispatch.mjs .` covers the bound, unbound and Pi cases above. The new assertion fails before the change (RED) and passes after it (GREEN).
  2. The attempt names the SDK file and the code that reads `ENABLE_TOOL_SEARCH`, with what `false` does.
  3. Windows: the env is set through `spawn`'s `env` object, which needs no quoting. State that, and that `withPathPrefix` keeps the key on win32. Linux and Windows CI run the test.
  4. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
- Impact map: at base 54162b39486fffc36f5d01e66828ad2f776a7363.
  - Consumers of the change: `dispatch` in `tools/isswf-dispatch-core.mjs` (evidence options at 1401-1412, `childEnv` at 1455-1457, spawn at 1462), called by `tools/isswf-dispatch.mjs`. The read-only notice of `READ_ONLY_MECHANISMS['acpx-mode-deny']` (756-762) is read by the model and stays unchanged.
  - Existing guards and checks: `tests/isswf-dispatch.mjs` (bound Claude argv at 2231, unbound Claude at 2560, Pi at 1880 and 2489, notice text at 285), `tests/isswf-dispatch-read-rules.mjs`.
  - Reusable helpers and contracts: `EVIDENCE_ROUTES` return shape `{ args, env, pathEntry? }`, `RESERVED_ENV_NAMES` (138), `withPathPrefix`.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: `tests/isswf-dispatch.mjs` covers the route's argv but not its env. This job adds the env case.
  - Build: no build step.
  - Dead code: Knip runs in CI. Add no new export.
  - Duplicated logic: none; use the route's existing env slot.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .` and `node tests/isswf-dispatch-read-rules.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check tools/isswf-dispatch-core.mjs tests/isswf-dispatch.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit with the env assertion, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-dispatch.mjs .\``, and the attempt's Method application report entry.
- Methodology considered:
  - isswf-writing: not selected: one sentence per language.
  - isswf-interview: not selected: the operator accepted R1 and started I0119 (Decisions 2026-12-20).
  - researcher: not selected: the coordinator compared the four review streams (Objective).
  - planner: not selected: one route change.
  - design principles: not selected: the trigger does not apply; the route's return shape is unchanged.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: the SDK must be shown to read the variable before the fix is trusted, and the live check is the next bound review.
  - isswf-debug: not selected: the cause is established from the streams.
  - isswf-tdd: selected: a cheap local regression on the launch env.
  - isswf-e2e: not selected: the trigger does not apply.
  - isswf-security: selected: the launch of a read-only child changes; confirm that no tool is approved or named that was not before, and that a parent env cannot override the value.
  - isswf-performance: not selected: the trigger does not apply.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md` → the SDK reading of the variable and the RED/GREEN pair; `.agents/roles/references/bound-review-evidence.md` → the route stays bound with the same three approved tools.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security and verification principles.

## Independent review

- Required: yes. Dispatch is a guard path, so gate-tamper floors Rollback cost at medium.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 54162b39486fffc36f5d01e66828ad2f776a7363
- Referenced input paths: `.factory/initiatives/I0119/plan.md`, `.factory/retrospectives/2026-12-20-i0117-i0114.md`, `tools/isswf-dispatch-core.mjs`, `tests/isswf-dispatch.mjs`, `docs/en/operations.md`, `docs/es/operations.md`, `.agents/roles/references/bound-review-evidence.md`.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0119/plan.md` at the checkpoint.
- Grounding or prior evidence: `tools/isswf-dispatch-core.mjs:138`, `191-207`, `756-762`, `1401-1412`, `1455-1465`, read at the target base; the four `/tmp/*.dispatch/stream.ndjson` files named in the Objective.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: the claim that the SDK honors `ENABLE_TOOL_SEARCH=false` rests on the variable's name in the SDK bundle; the worker confirms it.

## Dependencies and ownership

- Dependencies: None.
- Unblock condition for each dependency: none.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0119-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0119/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, medium.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: one attempt ending at the GREEN and docs commits and the attempt record.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0119-j001-a001`, integrated into `initiative/I0119`.
- Finite cumulative actor/correction-call and cost limits: one worker call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0119` with `isswf-integrate` after a passing review. A `gate-tamper-flagged` refusal goes to the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
