# Job brief

## Identity and authorization

- Job ID and brief revision: I0128 J002, r1
- Source issue or request: `.factory/initiatives/I0128/plan.md`, J002; P1 of `.factory/retrospectives/2026-12-24-v1141-and-director-pane.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-24, which quote the operator's answer and approve the change to which files a reviewer launch may read.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0128-j002-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0128-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the second code-only review of a change states its real round, and its reviewer can read the report of the previous one.
- Why this work is needed: in the three code-only re-reviews of the last work the handoff said round 1 and the reviewer was refused the earlier report, or the coordinator pasted it by hand.
- Size: S by lines, with one new read approval.
- Indicative time: about 10 minutes, a guide and not a limit. Source: the median of S jobs in the I0124 J002 brief, 10.2 minutes.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-handoff.mjs`: `codeReviewHandoff` (fixed `round: 1`, `priorReviews: []`), `writeHandoff` (the `{path, bytes, sha256}` blocks, `writeOnce` and `promptLines`), `commands` and `run`.
  - `tools/isswf-handoff-core.mjs`: `buildEnvelope` and the code-only checks of the handoff validator, which must keep verifying a handoff with and without the new block.
  - `tools/isswf-dispatch-core.mjs`: `verifiedHandoffPaths` lists the files whose Read every host's launch approves; its comment and that of `handoffReadOptions` name them.
  - `tools/isswf-dispatch.mjs` writes `result.json` (`kind: "isswf.dispatch"`, `role`, `status`, `dispatchId`, `finalText`).
  - `tests/isswf-handoff.mjs` (the code-only block), `tests/isswf-dispatch-guard.mjs` (code-only prompts) and `tests/isswf-dispatch.mjs` (approved reads).
  - Text: `.agents/skills/isswf-handoff/SKILL.md` ("Code-only review" and its refusal table), `.agents/skills/isswf-coordinator/references/review-dispatch.md`, `.agents/hosts/claude-code.md`, `docs/en/review.md`, `docs/es/review.md`, `docs/en/guards.md`, `docs/es/guards.md`, `docs/en/dispatch.md`, `docs/es/dispatch.md`, `CHANGELOG.md`, `tooling/quality/stale-statements.json`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the handoff, guard and dispatch tests cover the code-only route in round 1 only.
  - Build: none.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the new block follows the pattern of `checks` and `consumers`; do not add a second way to approve reads.
- Included paths or behavior:
  - `code-only` takes `--previous-handoff <absolute file>` and `--previous-result <absolute file>`, always together. The first is the handoff of the previous code-only review and the second is the `result.json` of its dispatch.
  - The new round is the round of the previous handoff plus one. The caller never states a round.
  - The report (`finalText`) is written beside the new handoff as a file of its own, with its path, bytes and SHA-256 in the envelope, with the round, base, candidate and dispatch ID it belongs to. The prompt gets one line that names it, and `priorReviews` stays a list of `V` records.
  - The launch approves the Read of that copy, on each host whose launch approves handoff files. The original files are never approved.
  - One sentence outside the objective, from V002 of J001: the list of what `runs/<run id>/` holds, in `docs/en/projects.md` and `docs/es/projects.md`, also names `stop-deliveries` (how many messages in a row Claude Code received at the end of a turn).
- Explicit exclusions: the `review` command and `isswf-review-prepare`, a delta diff for code-only reviews, records for code-only reviews, the coverage check, and the paths a bound `content` tool serves (J003).

- Acceptance criteria:
  1. With the two options, the envelope and the prompt lines carry the next round and the report copy, whose bytes equal `finalText`. A third review chains from the second one and says round 3.
  2. Named refusals, before anything is written: one option without the other, a relative path, a file that cannot be read or is not the expected kind, a previous handoff that is not code-only, a result that is not a finished `isswf-reviewer` dispatch or has an empty report, a report that does not name the previous candidate's full SHA, and a previous candidate that is not an ancestor of the new one or is the same commit.
  3. A bounded read: a previous file over the handoff's own size limits is refused.
  4. The dispatch guard accepts such a handoff, and the launch's approved reads gain exactly one path, the copy.
  5. Without the options the envelope, files and prompt lines are byte-identical in shape to today's; an existing test shows it.
  6. The guides in both languages, the handoff skill and its refusal table describe it. Every sentence that lists the approved handoff files names the new one.
  7. Paths with spaces work, and the tests use a project that is not this repository.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-handoff.mjs .`
  - `node tests/isswf-dispatch-guard.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-handoff.mjs .`.
  - isswf-security: a short note in the attempt: what a crafted previous file could make the launch approve, and why the copy is data for the reviewer.
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: guides in both languages and a skill change.
  - isswf-interview: not selected: the operator accepted the proposal with its behavior (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one small job.
  - design principles: selected: the handoff envelope is a contract.
  - execution principles: not selected: no retry or parallel ownership.
  - verification principles: not selected: no defect with an unknown cause.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the command has a cheap behavioral seam.
  - isswf-e2e: not selected: the first real use is the review after a correction.
  - isswf-security: selected: it changes which files a reviewer may read.
  - isswf-performance: not selected: no hot path.
  - isswf-observability: not selected: the envelope records it.
  - isswf-handoff: not selected: the job changes the tool; the coordinator prepares its review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: the envelope block. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a way to approve a read other than the copy.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0ba75afaf4ed841ab4b3676062e399ae8dcafc6d
- Referenced input paths: `.factory/initiatives/I0128/plan.md`, `.factory/retrospectives/2026-12-24-v1141-and-director-pane.md`
- Grounding or prior evidence: the impact map. No host behavior changes: the approval uses the existing file rules of each host.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: I0128 J001, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0128-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0128/jobs/J002/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0128-j002-a001`, integrated into `initiative/I0128`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
