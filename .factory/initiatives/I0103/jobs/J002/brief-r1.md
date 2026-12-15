# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J002, r1
- Source issue or request: I0102 pilot report and the operator start of I0103 (2026-12-14); operator request of 2026-12-15 to prepare J002-J005 in parallel.
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0103-j002` in its worktree only; no package installs; live probes allowed: at most two short model calls per agent (Claude `haiku`-class, Pi its selection) asking the role to write a file, run from the worktree with outputs kept in the attempt record. Coordinator: push, merge into `initiative/I0103` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on its `pi` selection through `tools/isswf-pi-launch.mjs` (`routes.claude` = `pi-launch`), as in J001.
- Coordinator-assigned ID; do not reuse it: I0103-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator; the index may predate J001, confirm with direct reads).
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-security.

## Objective

- Observable outcome: `isswf dispatch` launches a read-only role (reviewer, researcher, planner) so it cannot write files on Claude or Pi, and refuses a read-only launch for an agent whose table row declares no proven read-only mechanism.
- Why this work is needed: acpx permission flags are not a sandbox (I0102 probe 4: both agents wrote under `--deny-all`); Claude denies writes only with `mode=default` plus a deny policy (probe 5).
- Size: S.

## Scope and acceptance

- Included: a read-only mechanism field per agent row in `tools/isswf-dispatch-core.mjs` `AGENTS` (`:13-16`), applied for the read-only roles in `ROLES` (`:23`); Claude: `--config-option mode=default` and acpx's deny-all permission policy; Pi: the Pi side of pi-acp loads only the profile's read-only tool list (`.agents/hosts/pi/agents/isswf-reviewer.md:4` and siblings) and the isSWF extensions, by whatever pi-acp actually honors (find it first: settings, environment or arguments pi-acp passes to `pi --mode rpc`; record the evidence).
- Explicit exclusions: bound evidence tools (J003), usage (J004), version pinning (J005), guides and old launchers (J006, J007). Worker launches unchanged.
- Acceptance criteria:
  1. A read-only role on Claude adds `mode=default` and the deny-all policy to the acpx argv; a worker launch does not.
  2. A read-only role on Pi runs with only the profile's read tools (no `bash`, `edit`, `write`), by a mechanism shown in the attempt record from pi-acp's source or a probe.
  3. A read-only launch on an agent row with no read-only mechanism is refused with a named code before any process starts and writes no record (test with a stand-in row).
  4. Tests in `tests/isswf-dispatch.mjs` cover 1-3 with the stand-in ACP agent and no model; the live probe (permitted above) asking a reviewer to write a file fails on Claude and on Pi, with the result JSON stop reason and the absence of the file recorded.
- Checks and expected evidence: `node tests/isswf-dispatch.mjs .`, `node tests/isswf-dispatch-guard.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/isswf-verify.mjs --project <worktree> --tier job`; wall-clock time of each.
- Selected methods and required evidence: isswf-tdd: a test-only RED commit for criteria 1-3 failing on behavior, then GREEN. isswf-security: the trust boundary (what each agent can still do; Pi has no OS sandbox) is stated in the attempt record.
- Methodology considered: security selected (write boundary of review roles, deferred from J001 V001 F6); design principles selected (agent table field, not branches); researcher not selected (the pi-acp mechanism is a bounded lookup the worker records).
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-tdd/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`.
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
- Grounding: `tools/isswf-dispatch-core.mjs` `AGENTS` (13-16), `ROLES` (23), acpx argv (280-288); `tools/isswf-pi-launch.mjs` current Pi read-only route (`--tools` from the profile, `--no-extensions` plus `-e`, 197-199) as the behavior to preserve; I0102 probes 4-5.
- Pending decisions: None. If pi-acp offers no way to restrict Pi's tools, the worker stops and reports it; the coordinator asks the operator.

## Dependencies and ownership

- Dependencies: J001 (merged). Runs in parallel with the other jobs of J002-J005; J002, J003 and J004 each edit `tools/isswf-dispatch-core.mjs` (agent table, spawn arguments, result) and `tests/isswf-dispatch.mjs`: keep changes local to new table fields and helpers to limit merge conflicts.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0103-j002`, branch `i0103-j002`, from the target base.
- Coordinator owns the plan and this brief; the worker writes the attempt record.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` `pi` selection in `.factory/dispatch-selection.json`.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, one reviewer launch per round, three review rounds, two correction cycles.
- Commit policy: commits on the branch; the coordinator merges and resolves conflicts with the parallel jobs at merge time.
- Integration decision: covered by the initiative start once review passes and the job-tier stamp is on the head.
