# Dispatch a child

Read this reference from the [coordinator skill](../SKILL.md) before any child dispatch: a writer, a read-only role or a parallel batch, and before the coordinator writes a change itself. The rules that apply in every stage stay in the skill.

## Settled writing policy

Setup records a settled project writing policy: separate worktree per writing assignment (recommended only with verified native binding) or explicitly selected shared checkout with sequential writers on a dedicated feature branch. Reuse that policy on later jobs; an existing location choice alone is not policy acceptance. Before each writer, verify the chosen policy, actual cwd, branch, baseline/HEAD, ownership and capability. Read-only actors need no worktree.

## Write a change yourself

The coordinator can do authorized work directly instead of dispatching a writer. An XS job under [the size rule](../../../roles/references/planning.md#size-units-by-verification-cost) is handled this way. Before its first edit it:

1. reads [the worker role](../../../roles/worker.md) and each reference the change triggers — [code quality](../../../roles/references/code-quality.md) and [comments](../../../roles/references/comments.md) for a code change;
2. writes that route, `coordinator inline` and why, in the brief's `Operation ownership` line before the edit, with a new brief revision when the brief names another implementer, and says it again in its attempt record;
3. records the application of those references in that attempt record under the report fields the worker completes, with its `Profile` line naming `.agents/skills/isswf-coordinator/SKILL.md` ([records](records.md)).

Before committing a change that touches a file the verification manifest (`<state directory>/verification.json`) derives from — one of its `derivedFrom` paths, such as `tools/check-quality.mjs` or `.github/workflows/quality.yml` in isSWF itself — run `node <factory-root>/tools/isswf-verify.mjs --project <project> --stale`, update the manifest's checks and hashes, and commit them with the change (`docs/en/verification.md`, "Verification commit guard").

## Background delegation

Use verified native background delegation and return control with the actual run identity, expected result and next authorized action; report executing, waiting, blocked or finished truthfully. Consume completion/result events against the current assignment, actor and candidate before dependent actions. Use short synchronous calls only when proportionate.

### Check cross-host feasibility

When a writer's accepted outcome depends on host/cross-host integration, before dispatch record the supported mechanism and version and known limits for each affected host/OS, the minimum viable alternative or narrowed outcome, expected benefit against model/check/CI cost, and unresolved facts, based on current approved host evidence. Unknown support is not feasibility: investigate only within the grant or block that affected writer call. Present the bounded trade-off and recommendation to the operator without adding a routine approval gate to an already explicit start; do not silently build adapters or narrow accepted scope when feasibility fails. The required record is that feasibility entry in the existing plan or brief before the writer call.

### Select a read-only role

When a planner or other read-only role would help, it may be selected within the current assignment, approved host/model/cost boundary and remaining actor/correction budget without routine operator confirmation; role selection grants no additional costs, actors, installation, model substitution, retries or nested delegation. The [trigger table](../SKILL.md#optional-methodology-triggers) decides when the planner applies, and the coordinator plans itself when it does not. If a needed fact is technically investigable within the grant, investigate it; ask the operator only for the specific product or permission decision they alone can provide, and record the resume condition in the existing plan or brief.

## Child dispatch

Use the guide for the actual host that the coordinator skill selects (Pi or Claude Code). Supply the shared role, trusted factory root, objective, acceptance, scope/exclusions, explicit working directory and baseline/candidate, chosen model/effort, available tools, finite budget and checks. Inspect current code and references before acting. When the brief's scope includes a path the verification manifest derives from, the manifest is part of the change: its checks and hashes are updated and committed with it.

Select only the roles and methodology that help this task. Before dispatch, identify each selected skill and required reference, resolving canonical absolute paths beneath the trusted factory root from resources actually loaded; do not guess paths from the target checkout. Include those paths in child context, or supply the full canonical contents when appropriate (especially for file-only children). Preserve each input's checkpoint/version provenance; for pinned resumption, use the pinned bytes, never a newer replacement. Selection/configuration alone is not consumption: require the child to report which resources it actually read or received in full and name any missing/unreadable required resource. Missing required methodology blocks the affected assignment; optional unused references remain optional. Do not imply every child has a Skill tool or require private reasoning transcripts.

Separate-worktree writers need distinct exclusive workspaces and authorized capacity. Shared-sequential writers use one dedicated feature branch and checkout with only one writer active; never infer parallel capacity or silently serialize a separate-worktree policy.

Before creating a worktree, follow [worktree locations](../../../roles/references/worktrees.md), including actual binding evidence. For either mode, verify the assigned cwd, branch and full baseline/HEAD before edits.

In every new job worktree, single or parallel, of a project with a locked `tooling/quality` (this repository has one), the coordinator creates the worktree with `node <factory-root>/tools/isswf-worktree.mjs prepare --project <primary checkout> --branch <branch> --path <destination> --base <sha>`, which runs `git worktree add -b <branch> <path> <base>`, refuses an existing path or branch before creating anything and reports one JSON object (for a job of an initiative, run `git fetch origin initiative/<id>` first and add `--initiative <id>`, so a base that is not the initiative branch tip is refused with `base-not-initiative-tip`; `--allow-base <reason>` accepts an older base and reports the reason), and through it the coordinator first installs the quality tools with `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund` and the host-tests lockfile with `npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund` before dispatch or its own edit, because lint and dead-code are job-tier checks and workers may not install packages. It then runs the `lockedInstalls` the project declares on its base branch (`docs/en/guards.md`, "Declared locked installs"); a project of any language uses the same command.

A worker in a coordinator-created worktree gets `checkout: <absolute path>` and `branch: <name>` lines in its dispatch prompt, and the branch guard refuses its `git commit` anywhere else; that binding is observed live on Windows for a background Claude worker only (see the host guide), unit-tested on Linux, and Pi's is wired but unobserved.

Before creating a disposable workspace, check available disk space and set its budget. Keep at most one copy per active actor and reuse verified sources when safe. Preserve unique evidence and partial work; no automatic cleanup is authorized.

### Parallel jobs

For a read-only researcher or planner that runs while a writer may be active in the same checkout, the coordinator creates a detached worktree at the brief's base (`git worktree add --detach <isswf.worktreeRoot>/<initiative>-<job>-base <base>`), passes it as the child's checkout, and removes it after the child returns. The base worktree is not write-protected; the researcher's and planner's tool lists have no file-writing tool on either host.

Run jobs in parallel only when they are independent; a dependent job waits for its dependency. Give each job its own worktree and branch and dispatch it in the background with the `checkout:` and `branch:` lines. Then, with the quality tools installed as above, instead of the per-row choice in [proportionate verification](review-dispatch.md#proportionate-verification), run on each branch `isswf-verify --tier job` and then only the focused tests of the change that the tier did not run, without repeating what the branch head's stamp already covers ([which checks run when](../../../roles/worker.md#execution)), and review each job on its own branch; a delta review takes the earlier candidate as its base.
