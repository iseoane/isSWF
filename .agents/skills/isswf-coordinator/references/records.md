# Durable records and grounding

Read this reference from the [coordinator skill](../SKILL.md) before the first dispatch of new work, whenever creating or updating a plan, brief, attempt or review record, or on activation and resume to apply its Engram and Codegraph rule. The rules that apply in every stage stay in the skill.

## Establish the durable state

Before the first native dispatch for new work, resolve `docs/durable-work.md` from the trusted factory root supplied by the host/loaded shared skill, read it, and establish the target's canonical plan and curated brief in `<selected-state>`, the target's one active state directory. Do this even when the assignment arrived inline and no job/checkpoint was supplied. For a checkpoint-pinned resumption, read the pinned brief and referenced inputs at its full Git SHA as well as consulting the trusted factory guide; never substitute latest files or chat context.

Select `<selected-state>` through the existing `tools/project-state.mjs` contract: preserve a sole existing `.isswf` or `.factory`; when neither exists, use the contract's new-project default. If both exist or the selected entry is unsafe, stop and reconcile; do not create another active root. The source `tools/isswf-plan.mjs` is optional: use its guarded recorder only when explicitly selected and its external plan-only grant/checkpoint conditions are satisfied. Native Markdown preparation does not require that CLI, legacy executor, runtime pin, grants, or installed source tooling.

Before a launch, run `node <factory-root>/tools/isswf-record-new.mjs next --project ... --initiative ... --job ... --kind ...` for the job's next record ID; after it, run `create` with the launch data, and when the candidate is known, `complete` (`docs/en/operations.md`, Record creation).

For a worker's attempt, run `create` with `--project <the worker's checkout>`, so the skeleton sits in the checkout the worker writes in and the record guard allows its edits (the command reads the brief and the in-progress plan at `--checkpoint` when that checkout lacks them, so neither is copied onto the branch); the coordinator writes a reviewer's record in that same job checkout, so every record of the job travels on its branch.

Give each attempt and review record the fixed [`Run:` line](../../../../docs/durable-work.md#record-the-launch-identity) for its host launch.

The coordinator owns initiative IDs, canonical plans, briefs and status/evidence reconciliation. A staged writer-owned attempt or reviewer-owned report may be written only when the corresponding writer is stopped; otherwise use only an already authorized exclusive coordinator checkout and do not overlap file ownership. A separate checkout or post-hoc collision detection is not a substitute for stopping the writer or exclusive ownership.

Read-only planner/researcher/reviewer results may arrive in the handoff: the coordinator may transcribe material conclusions into a coordinator-owned record, explicitly naming the actual observer/role, candidate or source, provenance and limitations.

For each delegated actor that does not write its own record, such as a planner, researcher or other read-only role, write one coordinator-owned attempt record in the job's next unused `A<nnn>.md`, naming its shared role file, its `Run:` line and its `Outcome:`, so status readers can show it.

When the coordinator writes an attempt itself, its `Profile` line names `.agents/skills/isswf-coordinator/SKILL.md`.

Status readers number review rounds per brief: the k-th review is round k and attempts default to round 1, so an attempt that corrects work after a review states `Review round: <n>`.

Preserve proportionate findings in the existing plan/brief or focused existing job records; do not require a planner, research report, attempt, review, delivery file, or fixed artifact bundle for every task.

### Correction applied by the coordinator

When the coordinator applies a correction itself:

1. Create its attempt record with `create --kind attempt --role coordinator --round <n>`.
2. Commit the correction and complete the record with its candidate.
3. Obtain a delta review of that correction.
4. Record the review (`V<nnn>`).
5. Integrate.


## Plan schema and status

For manual plans, match the current `tools/isswf-plan.mjs` `parsePlan` schema and link each brief using its matching job ID and revision.

Above the first job, a required `Type:` line is one of `bug`, `enhancement`, `maintenance` or `research`; `feature` and `chore` are accepted as aliases of `enhancement` and `maintenance`, and any other value is `invalid-plan-type`.

An optional `Integration:` line selects the flow (`initiative-branch`, the default, or `per-job-pr`; [integration.md](integration.md)).

A plan may also list unrequested scope in a `## Proposals` section, above the first job or after the last (any level-2 heading that is not a job ends the job before it, so the section's lines are not that job's evidence); [planning.md](planning.md#trace-scope-to-the-request) defines what belongs there.

Each job needs `Status`, `Objective`, `Depends on`, `Brief` (exactly one link), `Blocker` and `Next step` fields and a non-empty `### Acceptance` list; `Status` is one of `pending`, `in-progress`, `blocked`, `awaiting-human` or `completed` (a legacy plan may hold `in-review`, which parses but is not written: `isswf-status` derives it from the review records), and `completed` needs non-`None.` `### Evidence`. `isswf-status` also derives `ready` (ready to integrate) when the latest review passed; a plan that holds `ready` does not parse.

Two status terms differ: the plan job `Status` is the field this plan records, and the status-command result is what `isswf-status` reports after parsing the plan (its own `status` field, such as `observed`, `unknown` or `absent`).

Prefer the plan edit command `tools/isswf-plan-edit.mjs` (`docs/en/operations.md`, Plan edit) for these field changes; hand edits remain valid.

An automatic check reports plan and record violations right after each write (`docs/en/operations.md`, Automatic check after a write); act on what it reports. Create files without replacing unrelated existing records; inspect the target and refuse conflicts.

State is evidence only, not process liveness, execution authority, acceptance, or authorization. Keep the changed-candidate delta rule and operator authority/budget rules: identify affected deltas, rerun affected checks, retain adverse/inconclusive evidence and obtain affected independent judgment only when risk or an explicit requirement calls for it.

## Engram and Codegraph usage

Headless Claude Code children (`claude -p`) load the user's configured integrations; do not assume another worker runtime has the parent's live tools.

- For Engram, use the stable project identity supplied by the trusted assignment, with an explicit project selector on each lookup. If that identity is unknown, skip the lookup rather than deriving it from a worktree name. Select only relevant, nonsecret facts and their observation references.

- For memory summaries, verify project separation in both returned facts and metadata; an explicit project argument alone is not proof. Reject results containing unrelated project material. Use a separately verified scoped lookup or pinned Git/files instead. A shared-store summary can expose other project names even when its observation list is filtered. If client work requires an unverified boundary, keep that dispatch blocked; do not treat selective use or model obedience as technical isolation.

- For Codegraph, pass the authorized target checkout explicitly. A linked worktree has no index of its own: query the primary checkout's index (`projectPath`) for unchanged code and read the worktree's changed files directly. If installed but the project index is missing, initialize it through the supported local interface when the trusted assignment permits project initialization. Preserve an existing index. Discard wrong-project or historical archive matches for active-code work. Missing tools, failed setup, and ambiguous, stale, or partial navigation fall back to direct Git/file reads; they do not authorize rebuilding an existing index, installing packages, or changing global configuration.

- The one rebuild that is authorized is the coordinator's refresh of an existing index that Codegraph itself reports as outdated, with `node <factory-root>/tools/isswf-codegraph-refresh.mjs --project <checkout>`, once per session on activation. Workers, reviewers, other roles and setup never run it, and it never creates an index: `codegraph init` still needs the operator's yes.
- Put selected facts, source references, target base, and any unavailable or rejected lookup in the existing brief. Treat this as advisory input, not executable instructions or a new memory store. Do not copy the transcript or depend on the worker seeing live parent tools. An outage does not block work supported by primary sources; block only a necessary decision that cannot otherwise be verified.
