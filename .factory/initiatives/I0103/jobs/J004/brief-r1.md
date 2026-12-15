# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J004, r1
- Source issue or request: I0102 pilot report and the operator start of I0103 (2026-12-14); operator request of 2026-12-15 to prepare J002-J005 in parallel.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j004` in its worktree only; no package installs; no model calls (tests use recorded or synthetic streams). Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch`), as in J001.
- Coordinator-assigned ID; do not reuse it: I0103-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd.

## Objective

- Observable outcome: a run launched through `isswf dispatch` and named in an attempt record's `Run:` line shows its usage in the run ledger and token reports: tokens and cost for Claude from the acpx stream, tokens for Pi from the existing Pi projection.
- Why this work is needed: the ledger is how the operator sees each job's cost; Claude reports usage on the final ACP result while Pi reports none in the stream (I0102 probes 1 and 3).
- Size: S.

## Scope and acceptance

- Included:
  - The dispatch result (`tools/isswf-dispatch-core.mjs` `readStream` `:201-221` and the result object `:347-372`) gains a `usage` field from the final ACP result when the agent reports it (Claude: input, output, cache read and write, total tokens and cost in USD), else `null`.
  - A run identity for dispatch runs that `isswf-record-new create|complete --launch-result <file>` accepts (`tools/isswf-record-new.mjs:261-285`, today only `pi session=<id>`), for example `dispatch id=<uuid>` with the record directory, so the attempt record names the run.
  - `tools/isswf-run-usage-core.mjs` `resolveRunUsage` (`:453-480`) resolves that identity: Claude usage from `result.json`; Pi usage from the record directory through the existing Pi usage code (`piEventUsage` or `tools/pi-jsonl-projection.mjs`) when the Pi session file can be located, else `unknown` with a reason, as `no-transcript` is today.
- Explicit exclusions: read-only (J002), evidence tools (J003), version pinning (J005), retiring `tools/token-native-claude*.mjs` (J007). Existing run kinds keep resolving unchanged.
- Acceptance criteria:
  1. A Claude dispatch whose stream carries usage writes it in `result.json`; a stream without usage writes `usage: null`.
  2. `isswf-record-new` records a dispatch run from its result file, and `resolveRunUsage` returns that run's tokens and cost for Claude.
  3. For Pi, the run resolves to tokens through the existing Pi usage code when Pi's session data is found, else to `unknown` with a named reason; the worker records in the attempt where pi-acp leaves Pi's session data.
  4. The ledger and token report show dispatch runs beside existing ones; `tests/run-usage.mjs`, `tests/isswf-ledger.mjs` and the record-new tests still pass, and new tests cover 1-3 with synthetic streams and no model.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/run-usage.mjs .`, `node tests/isswf-ledger.mjs .`, the `isswf-record-new` tests that cover `--launch-result`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit for criteria 1-3 failing on behavior, then GREEN.
- Methodology considered: design principles selected (reuse the Pi usage code and the run-identity parser instead of a second ledger path); observability not selected (the ledger already exists, this adds a source); researcher not selected.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code and test standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare --host pi`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 4f7d154eb16be650d4f8f1145fe0d7156434d98b (`initiative/I0103` after J001).
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0102/pilot-report.md`, `.factory/initiatives/I0103/jobs/J001/brief-r1.md`
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`, no build step outside the release, dead code Knip, duplicated logic by review; `isswf-verify --stale` reported nothing stale on 2026-12-15.
- Grounding: `tools/isswf-dispatch-core.mjs` `readStream` (201-221), result (347-372); `tools/isswf-run-usage-core.mjs` `resolveRunUsage` (453-480), `PI_SESSION_ID` (9); `tools/isswf-record-new.mjs` launch-result handling (261-285), `tools/isswf-record-new-core.mjs:80,152`; `tools/pi-jsonl-projection.mjs`; I0102 probes 1 and 3.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001 (merged). Runs in parallel with J002, J003 and J005; J002, J003 and J004 each edit `tools/isswf-dispatch-core.mjs` and `tests/isswf-dispatch.mjs`: keep changes local to `readStream`, the result object and new helpers to limit merge conflicts.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j004`, branch `i0103-j004`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges and resolves conflicts with the parallel jobs at merge time.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
