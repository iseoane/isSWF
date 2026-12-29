# How the factory works

[Home](../../README.md) · [Español de España](../es/reference.md)

isSWF combines instructions for agents with tools that record, run, and inspect authorised work. A Markdown profile alone does not create a running agent.

## How work is decided and who decides it

You decide the goal, what the factory may do and whether to accept the result. The coordinator decides the path: it reads your request, checks the code and the project records, and picks the smallest route that fits. It can start the work, investigate first, interview you, or diagnose a bug whose cause is unknown. A decision that only you can make stops the step that needs it, not the safe work around it, and is recorded as `awaiting-human` with the exact question.

| Decision | Who takes it |
| --- | --- |
| The goal, what is allowed, and accepting the result | You |
| The path, the plan and each job's brief | The coordinator |
| Doing the work and checking it | A worker |
| An independent judgment, when the risk calls for one | A reviewer, in a separate context |
| Integrating the finished pull request (PR) into the base branch | You: by starting an initiative, which authorizes merging its jobs once their review and checks pass, or by deciding on each PR when you started one job or one feature |

The interactive flowchart shows the same decisions step by step, with the questions each step asks itself: [English](https://iseoane.github.io/isSWF/docs/en/workflow.html) or [Español](https://iseoane.github.io/isSWF/docs/es/workflow.html). To read it offline, open [the English page](workflow.html) or [the Spanish page](../es/workflow.html); the [overview image](workflow.svg) shows the same flow in one picture. The flowchart is a navigation aid, not the authority for current behavior: the guides it cites are. The site is published manually, and the [documentation index](index.md#published-site) says how.

## Splitting work into jobs by size

The coordinator splits an assignment into jobs, small slices that each deliver something you can verify. Each job gets a size, XS, S, M or L, chosen by how costly it is to verify. XS is a change to one file of about 20 lines that changes no contract, permission or record format: the coordinator implements it itself, without a worker, runs its focused checks and keeps one independent review round. Four questions decide the rest:

1. How many distinct user-visible flows or screens must the reviewer check?
2. Does the change carry concurrency, timing or security risk?
3. Can an independent reviewer read the whole change in one pass?
4. Would the worker have to improvise design decisions?

| Size | Meaning | What happens |
| --- | --- | --- |
| XS | A change to one file of about 20 lines that changes no contract, permission or record format. | Implemented by the coordinator itself, with its focused checks and one independent review round. |
| S | One flow, no special risk, one review pass. | Dispatched as it is. |
| M | Two or three related flows, or one well-bounded special risk. | Dispatched as it is, unless it is close to L; then split like an L. |
| L | Anything else. | Split into independently useful S or M parts. Only an explicit operator decision, recorded in the plan, keeps one whole. |

A job that changes dispatch or guards together with a host boundary (the Claude, Pi or Windows launch, permission or path handling) is at least M, and its brief grants three correction cycles instead of two. Beyond the XS bound, no line count or other number decides the size, and when in doubt the smaller size is chosen. Sizing is part of the plan text and adds no approval step. See [planning guidance](../../.agents/roles/references/planning.md#size-units-by-verification-cost).

## Which tests run and when

Checks are chosen by the risk of the change, not run in bulk. In this repository the rule has three levels, and the project's own setup records its checks:

| When | What runs |
| --- | --- |
| For each job | The focused tests while the code changes, then the job-tier verification once on the final commit, then only the required checks it did not run, such as a focused test or the documentation check. |
| At the close of an initiative | The full quality check, once, at the closing commit. Earlier only when the change touches packaging. |
| On every PR | When the project delivers through GitHub, the full check in continuous integration (CI), which must pass on the exact head before an authorized merge. |

A local run that skips the full check says so in its report.

Setup proposes the checks for a project and you approve them. It inspects five quality areas (lint, tests, build, dead code and duplicated logic) without running untrusted scripts. From what it finds it proposes a file, `verification.json`, that lists the checks, and writes it only when you approve. `tools/isswf-verify.mjs` runs those checks by tier (`job` or `initiative`) and, after a clean run in which every check passes, writes a stamp that the [integration gate](integration.md#integration-gate) checks (and, in `enforce` mode, requires). Setup also proposes a check table for the project's `AGENTS.md`, by kind of change; you keep your own rules, take the proposal or merge the two. See [quality checks](development.md#quality-checks) and the [verification runner](verification.md#verification-runner).

## Three ways to verify

The coordinator picks the least costly way to verify that covers the acceptance criteria and the risk. [Review selection](../../.agents/roles/references/review.md#choose-sufficient-verification) defines each way, and the [glossary](../../GLOSSARY.md) names them.

| Way | What it checks | Typical use |
| --- | --- | --- |
| Mechanical (also called deterministic) | A fixed procedure gives the same result every time: bytes, hashes, links, references and tool output. | Moved files, generated indexes, link replacements. Tools and guards also run this way of verifying. |
| Empirical | Tests or user journeys, run on the exact candidate, observe each acceptance criterion. Each relevant test must also have failed once under a deliberate fault. | Behavior that can be executed. |
| Semantic | A reviewer reads the change and its consumers and judges it. | Product decisions, permissions, shared contracts, methodology text, claims that running cannot establish. |

A change can combine them. A mechanical or empirical result can close a covered change without a model call, unless the risk or an explicit rule requires an independent reviewer. The author's own checks never count as independent.

Hooks and guards make some rules deterministic as well. The Claude Code plugin and the Pi extensions refuse, before it runs, a commit on the wrong branch, a record written outside the worker's checkout, a direct `Agent`-tool or `subagent` dispatch to an isSWF role, raw `acpx` and the retired Pi launcher, a delegation that fails its conditions, or a shell command that waits on CI in a loop. Every role is delegated through `isswf dispatch`. See the [dispatch guard](guards.md#dispatch-guard), [shell command guard](guards.md#shell-command-guard), [branch guard](guards.md#branch-guard), [record location guard](guards.md#record-location-guard), [plan commit guard](guards.md#plan-commit-guard) and [records push guard](guards.md#records-push-guard). They are process rules, not permissions.

## More safeguards and reports

These run beside the work, and the reference pages that the [operations guide](operations.md) lists describe each in full. None is a permission: they remind, report or refuse, and most fail open when they cannot read what they need. Where a source records the host, version or platform on which something was observed, it is repeated here.

| What | What it does | Details |
| --- | --- | --- |
| Compaction reminder | When a session that loaded the coordinator skill compacts its conversation, the first turn afterwards reminds the model to reload the skill and to check the records against the summary; the records win. In Claude Code the summary is also asked to keep the active job, brief, candidate, budgets and open decisions. Pi cannot steer its summary, so its reminder states that no dispatch was recorded. In Claude Code, observed on a manual `/compact` only; the automatic trigger was not observed. With Team or Enterprise managed settings the summary is not steered. | [Compaction](session-reminders.md#compaction) |
| Integration gate | Before `git merge <branch>`, a push of a branch other than the base, or `gh pr create`, the host looks for the stamp that a clean `isswf-verify --tier job` run leaves for each commit. The setup record's `- Integration gate:` line is `off`, `observe` or `enforce`; a missing line means `observe`, which adds a note naming the unstamped commit, and `enforce` refuses the command. While an initiative is open, `gh pr create` from another head than its `initiative/<ID>` branch also needs a body line `Outside initiative: <reason>`. In Pi the note is not verified live. | [Integration gate](integration.md#integration-gate), [verification runner](verification.md#verification-runner) |
| Review coverage check | `isswf-handoff coverage` lists every commit that no recorded review covers and fails with `unreviewed-commits`. `tools/check-quality.mjs` runs it, so CI fails a ready (not draft) PR or a push to `main` with an unreviewed commit (a draft PR and a local run only warn), and the coordinator runs it before pushing a job branch, before `gh pr create` and before a merge. A pass shows that reviews cover the commits; it is not a review verdict. | [Review handoff and coverage check](review.md#review-handoff-and-coverage-check) |
| Next job and snapshot | `isswf-status --next` prints only the job to start next, the first pending job whose dependencies are all `completed`, or why there is none (`awaiting-human`, `in-flight`, `blocked`, `waiting-on-dependencies` or `none`). `isswf-snapshot` prints a JSON snapshot of every open initiative. Both read recorded plan state, call no model and grant no execution. | [From a source checkout](operations.md#from-a-source-checkout), [initiative snapshot](status-and-usage.md#initiative-snapshot) |
| Job flow | `isswf-flow` prints which flow a job takes, `light` (evidence and the job-tier stamp, no independent review) or `full`, the facts that decided it, its current step and the exact next command. Only a size of XS or S, a valid `## Flow` block in the committed brief, listed and non-sensitive changed paths and no adverse review give `light`; anything else is `full`. `isswf dispatch` refuses a reviewer for a `light` job. It reads only and calls no model. | [Job flow](integration.md#job-flow) |
| Package-acquisition refusal | The shell command guard refuses commands that fetch packages, such as `npx`, `npm install` and `pip install`. It refuses the other fetch commands that the [guards page](guards.md#shell-command-guard) lists, and allows the [locked installs a project declares](guards.md#declared-locked-installs) on its base branch, run exactly as written at the root of a checkout. It allows the documented locked installs, `npm ci --prefix tooling/quality --ignore-scripts` and `npm ci --prefix tooling/host-tests --ignore-scripts`, and the pinned delegation install `npm ci --prefix <pinned prefix> --ignore-scripts` for an absolute prefix ending in `/isswf/acpx` whose `package.json` and `package-lock.json` match the release's `delegation/` pair byte for byte and which has no overriding `npm-shrinkwrap.json`; a stale, mismatched or missing pair, or an overriding `npm-shrinkwrap.json`, is refused. The refusal names the rule and the alternative and is not a retry signal. It reduces mistakes and is not a sandbox. | [Shell command guard](guards.md#shell-command-guard) |
| Token and cost reports | `tools/token-report.mjs` summarizes token counts you supply, offline and without a model call. `isswf-snapshot --usage` reads the transcripts the hosts already write and adds token counts per run, and a cost only for a model with a known price. Capturing usage during a session is opt-in. Costs are estimates from recorded counters, not billing, and a missing counter is never read as zero. | [Offline token summary](status-and-usage.md#create-an-offline-token-summary), [run usage](status-and-usage.md#run-usage) |
| Record check after writes | When an edit or write leaves a plan, attempt or review record with a violation, the check of `tools/isswf-record-check.mjs` runs and the model sees each violation in the same turn. It only reports: it never edits a file, blocks a write or starts work. | [Record check](records.md#record-check), [after a write](records.md#automatic-check-after-a-write) |
| Initiative close gate | A commit that makes every job of an initiative `completed` is refused unless the initiative's `close-verification.json` is a valid record in which every check passed. `isswf-verify --tier initiative --record I0001` writes it, or the coordinator does after a passing manually dispatched CI run. The record shows that a coordinator recorded the checks, not that they ran on that head. | [Plan commit guard](guards.md#plan-commit-guard), [verification runner](verification.md#verification-runner) |
| Projects and installed versions | `tools/isswf-projects.mjs list` shows the projects that setup recorded in a per-user inventory, with stale paths kept. `versions` shows the isSWF versions each host has installed: Claude Code cache versions, active or orphaned with the expected host sweep date, and Pi's single checkout. It also lists projects whose recorded version differs. Both only read; isSWF deletes no version. Projects set up before 1.10.0 appear after their next setup. | [Project inventory](projects.md#project-inventory) |

## Parallel work in worktrees

Independent jobs can run at the same time, each in its own Git worktree (a second checkout of the same repository) and on its own branch. A job that depends on another waits for it. Setup offers a folder for the worktrees, by default next to the repository as `../<repo>-worktrees/<feature>`, kept in your local Git configuration as `isswf.worktreeRoot`.

Each background worker is told its checkout and branch, and the branch guard refuses its commits anywhere else. Each branch is checked and reviewed on its own. New initiatives integrate through the initiative branch by default; a plan that states `Integration: per-job-pr` integrates as one PR per job or one batched PR.

This was observed with Claude Code background workers on Windows. Foreground workers, live Linux and Pi were not observed. See [parallel work](dispatch.md#parallel-work), the [installation guide](installation.md#initialise-a-project) and the coordinator's "Parallel jobs" section in its [dispatch reference](../../.agents/skills/isswf-coordinator/references/dispatch.md#parallel-jobs).

## How changes reach main

What happens to a finished change depends on the delivery choice recorded at setup. Starting an initiative covers merging its work into the base branch on green CI; starting one job or one feature does not. The base branch is `main` by default, and the coordinator merges each job of a started initiative once its review and checks pass. The records-only grant below covers records only. The default flow needs it, a remote and CI: see [what the default flow needs](installation.md#what-the-default-flow-needs).

| Mode | What happens |
| --- | --- |
| Default, with GitHub | The coordinator pushes the feature branch and opens a pull request (PR). Continuous integration (CI) must pass on the exact head. After an initiative start the coordinator then merges; otherwise you decide whether to merge. |
| Records-only direct push (needed by the default flow) | Setup offers this as a separate grant and records `- Records-only direct push: granted` in `project-setup.md` only if you say yes. Job and initiative close records, and other changes only under `initiatives/`, to a retrospective Markdown file directly under `retrospectives/`, or to the proposals page `docs/en/future-actions.md` and its Spanish mirror, then go straight to the base branch. Code, other docs, instructions, templates and tests always keep the PR and CI path. |
| Local mode, no remote | Setup records local tracking: no GitHub account, repository, labels or remote calls are needed. Plans and jobs still live under `initiatives/`, and nothing leaves your machine until you publish it. With no remote, the default flow cannot finish an initiative. |

The records push guard enforces the second row: it refuses a push to the base branch that carries any other path or lacks the grant. Like the other guards it is a process rule, not an authority. See [delivery](../../.agents/roles/references/delivery.md), [setup](../../.agents/skills/isswf-setup/SKILL.md) and the [records push guard](guards.md#records-push-guard).

## Skills, roles, references and principles

The instructions in `.agents/` come in four kinds, each with its own folder:

| Kind | What it is | Where |
| --- | --- | --- |
| Skill | A task you can ask for by name, or the coordinator can select. It has an observable outcome. | [`.agents/skills/`](../../.agents/skills/) |
| Role | The responsibility a delegated agent takes: worker, researcher, planner, diagnostician, reviewer, delivery or retrospective. | [`.agents/roles/`](../../.agents/roles/) |
| Reference | Detailed rules that a skill or role reads only when they apply, such as [review](../../.agents/roles/references/review.md), [planning](../../.agents/roles/references/planning.md) or [property tests](../../.agents/roles/references/property-tests.md). | [`.agents/roles/references/`](../../.agents/roles/references/) |
| Principle | A reference that holds general judgment rather than a procedure: [design](../../.agents/roles/references/design-principles.md), [execution](../../.agents/roles/references/execution-principles.md) and [verification](../../.agents/roles/references/verification-principles.md). The coordinator supplies one only when it applies; none is a checklist. | `.agents/roles/references/` |

The host guides in [`.agents/hosts/`](../../.agents/hosts/) describe how Pi and Claude Code dispatch each role through `isswf dispatch`. The next section lists the skills.

## Skills you use

| Skill | Purpose |
| --- | --- |
| `isswf-setup` | Prepare a project or inspect a proposed installation update. |
| `isswf-coordinator` | Clarify an assignment, choose the next step, coordinate authorised work, and explain the result. |
| `isswf-writing` | Create, revise, or review documents with the right approach for humans or agents, in any project. |
| `isswf-understanding` | Understand a topic or system, clarify an explanation, or learn through practice and feedback. |
| `isswf-howto` | Find which skill, role or flow fits your situation and get a prompt for the coordinator or a direct skill command, without starting work. |
| `isswf-director` | Show every inventoried isSWF project with its initiatives, the next eligible job and what awaits you, from one read-only command, or hand one task you grant to a project's coordinator. |
| `isswf-pr` | Prepare PR descriptions and authorized updates with evidence and a mandatory risk assessment. |
| `isswf-issue` | Report independent bugs or propose features and improvements, with verified routing and mandatory `needs-triage`. |
| `isswf-triage` | Triage existing issues into native briefs: ready for an agent, needs information, duplicate, or technical grounding. |
| `isswf-interview` | Opt-in interview that asks one question at a time, with a recommended answer (two or three alternatives with trade-offs and a recommendation for open gaps), to close gaps in scope, product intent or acceptance, for large or unclear work or when you ask. |
| `isswf-e2e` | Create, run or maintain executable tests of critical user journeys, with Playwright or another driver suitable for the real interface. |
| `isswf-debug` | Reproduce defects, investigate causes and return a causal diagnosis or explicit uncertainty. |
| `isswf-review` | Review an exact candidate against Standards and Spec with proportionate evidence. |
| `isswf-handoff` | Generate the exact diff file, digest and review envelope that an unbound reviewer needs, and check that no commit after the last reviewed candidate escaped review. |
| `isswf-retrospective` | Learn from a closed initiative when you accept the proposed retrospective, from an explicit session close, or when you ask for one, through local improvement drafts. |
| `isswf-tdd` | Use an observed red-green-refactor loop for explicitly requested TDD or a selected useful regression seam. |
| `isswf-security` | Model threats, assess a bounded security surface or implement explicitly authorized hardening. |
| `isswf-performance` | Diagnose measured slowness, evaluate a performance budget or optimize a demonstrated bottleneck. |
| `isswf-observability` | Design, assess or implement focused logs, metrics, traces and alerts with privacy and cost limits. |

In Pi, invoke them with `/skill:`. In Claude Code, use `/isswf:`.

The writing skill determines the audience from the request and document context. It asks you when the audience is unclear and follows the target project’s language and documentation conventions. Use `/skill:isswf-writing` in Pi or `/isswf:isswf-writing` in Claude Code. It does not require project activation.

The understanding skill selects reformulation, explanation, or practical learning from your request. It adapts to your demonstrated knowledge and asks only when an ambiguity would change the response. Use `/skill:isswf-understanding` in Pi or `/isswf:isswf-understanding` in Claude Code. It works across subjects and projects without creating courses or progress records by default.

The howto skill answers "which isSWF resource fits this?" without spending a run. It reads the canonical skill, role or flow file before pointing to it, checks the active `.isswf/` or `.factory/` state and the setup record only when they change the answer, and ends with a prompt you can send to the coordinator, plus a direct `/skill:` or `/isswf:` command when that skill documents direct use. A request for work is treated as a coordinator task, not done by the skill. It differs from the understanding skill, which explains a topic. Use `/skill:isswf-howto` in Pi or `/isswf:isswf-howto` in Claude Code. It does not authorize implementation, setup changes or publication.

The director skill runs `tools/isswf-projects.mjs portfolio` and shows its table: each inventoried project, its initiatives, the next eligible job of the open ones and the jobs that report a blocker. It never acts in another project itself (it does not edit, commit, push or merge there); it may only launch that project's coordinator, and authority stays with you in each project. When you state a task and its grant in that session, it can also hand them to one project's coordinator with `tools/isswf-director.mjs launch` and report the result with `status`; while that coordinator works, it can pass it what you want to say, word for word, with `message`, without stopping it and without widening the grant; the coordinator applies that project's own rules and guards, and the director still never edits, commits, pushes or merges there. Use `/skill:isswf-director` in Pi or `/isswf:isswf-director` in Claude Code. See [Project inventory](projects.md#project-inventory) and [Handing a task to a project's coordinator](projects.md#handing-a-task-to-a-projects-coordinator).

The interview skill is opt-in. It investigates code, docs and the glossary first, then asks one question at a time in dependency order, each with a recommended answer (or two or three alternatives with trade-offs and a recommendation when a gap is open), with no fixed question count. Answers are recorded in the initiative plan as confirmed by the operator, and planning and briefs are prepared from that record; if you stop it ("enough, decide"), the remaining points are recorded as explicit assumptions. The coordinator proposes it in one line for large or unclear work; it is not needed when the specification has no gaps, meaning the agent does not have to presume, infer or decide anything. Use `/skill:isswf-interview` in Pi or `/isswf:isswf-interview` in Claude Code at any time. It does not authorize implementation or publication.

Apart from the interview, before the first brief of each initiative the coordinator sends you one short message: what it assumes, then up to four numbered questions, each with a recommendation. It asks when you will see the change, when it affects cost, accounts or models, or when another option is reasonable, and waits only when it asks something. If you have said that you want no questions, it records your words and still lists the assumptions. The plan keeps the questions, answers and assumptions under `## Before the start`, and the [commit guard](guards.md#plan-commit-guard) refuses that first brief without them. The guard cannot tell whether a question is good or an assumption is missing: read the list and object before the work starts.

The PR skill works directly or through Delivery. It inspects the candidate, explains scope and verification limits, and assesses risk even for documentation-only changes. Delivery supplies its identities and evidence and reuses the same assessment. Use `/skill:isswf-pr` in Pi or `/isswf:isswf-pr` in Claude Code. Drafting does not authorize publication or merge.

The issue skill distinguishes independent findings from errors in the current implementation. It routes a sanitized report to the project or factory repository, checks duplicates, and requires the existing `needs-triage` label before creation. Missing destination access, publication permission, or label support leaves a draft or explicit blocker. Use `/skill:isswf-issue` in Pi or `/isswf:isswf-issue` in Claude Code. Creating a report does not authorize implementation.

The E2E skill inspects the target's existing harness and selects a small set of useful user journeys. It supports browser, CLI, terminal and API paths; Playwright is optional, not a dependency for every project. It creates runnable tests, fixtures, a journey map and local/CI commands rather than relying on an agent to perform the checks manually. Use `/skill:isswf-e2e` in Pi or `/isswf:isswf-e2e` in Claude Code. Dependency installation, real accounts, provider calls and publication still require their own permission. Unrun tests are draft coverage, not a verified suite.

The debug, review, retrospective and TDD skills expose existing procedures without making them compulsory stages. The coordinator and applicable role profiles select them conditionally. Use `/skill:isswf-debug`, `/skill:isswf-review`, `/skill:isswf-retrospective` or `/skill:isswf-tdd` in Pi; Claude Code exposes the same names under `/isswf:`. Independent review still requires a separate authorized context. Retrospectives preserve active jobs and produce drafts, not policy changes or execution grants.

Code review starts from the accepted behavior and relevant tests before tracing the implementation and affected consumers. It examines the resulting structure, prioritises evidence-backed findings by impact, and checks dependency changes at their installation boundary. A targeted fault-injection experiment is optional and requires an authorized disposable copy; it never modifies the reviewed candidate or gives a text-only reviewer tools. A coverage gap is distinct from a defect in the unchanged candidate.

Installed workers receive the pinned debug and TDD skills as read-only methodology alongside E2E when the release supplies them. Native diagnostic and review callers include their selected skill from the same methodology checkpoint as their role; historical pins keep their original resources. Text-only callers do not gain tools, global skills or parent integrations. These resources do not add a retrospective dispatcher or change host isolation guarantees.

Security, performance and observability are optional specialised workflows, not extra stages for every job. Use `/skill:isswf-security`, `/skill:isswf-performance` or `/skill:isswf-observability` in Pi, or the same names under `/isswf:` in Claude Code. Security starts with assets, trust boundaries and plausible abuse; it does not authorize exploitation or certify compliance. Performance requires a correctness-checked baseline and comparable measurements before a speedup claim. Observability starts from operational questions and bounds sensitive fields, metric cardinality, export and retention. It does not turn telemetry into proof of current process state.

The applicable coordinator and role profiles select these resources conditionally. The coordinator supplies each child the selected resources from the same checkpoint as its role. Historical checkpoints retain their original resources. A supplied skill does not add tools, production access or provider permission.

The shared design reference also covers domain language, useful interfaces, resulting complexity and significant decision records. It preserves each target's glossary and existing decision mechanism; it does not require a new architecture skill, an ADR for every choice or renamed persisted fields.

Skills expose independently requested tasks with an observable outcome. Role references supply conditional guidance inside those tasks, such as design principles, test quality and permissions. They remain references rather than becoming mandatory standalone workflows. If a guide later gains its own entry point, keep the detailed rules in one canonical resource instead of copying them into a second skill.

## Default feature delivery

In a prepared project, a trusted request to start or implement a feature selects the coordinator-led path through implementation, checks, required review and corrections, feature-branch commit/push, PR creation or update, required exact-head CI and PR delivery. You do not need to authorize those same covered steps again at every phase. The current request supplies the bounded authority; setup policy, an issue label or a passing test alone does not. Prepare-only, read-only, local-only and explicit project restrictions override this default. Other assignment types use it only when selected.

Setup resolves stable runtime/model, execution-budget, workspace, check and delivery choices before normal work. Later availability and integrity checks still apply. A human-only definition or setup decision becomes `awaiting-human` with a concrete question; a technical wait is recorded as a technical blocker rather than generic approval. Unless you started the whole initiative, the delivered verified PR also becomes `awaiting-human` for integration into `main` or the selected base. A feature start includes no merge, and no start includes auto-merge, a direct integration-branch push, a deployment or a release.

The coordinator owns this continuity through existing tools; returning from a prepare-only helper is not a reason to wait for another prompt. This is not a new background service, automatic scheduler or promise of recovery while the session is closed. See [your first request](getting-started.md) and the [agent workflow contract](../../.agents/roles/references/feature-delivery.md).

## People and agents

You decide the product goal and what is permitted. The coordinator owns the plan and selects help when useful:

| Role | What it contributes |
| --- | --- |
| Worker | Implements a bounded change and checks it. |
| Researcher | Investigates a technical question and returns evidence. |
| Planner | Proposes useful units of work, each sized XS/S/M/L by how costly it is to verify, and their dependencies. |
| Diagnostician | Investigates a defect whose cause is unclear. |
| Reviewer | Assesses the chosen change and its evidence independently when that judgment is required. |

Setup configures the agent composition as well as models and effort. It records enabled or conditional roles, selection triggers, supported executors and tool boundaries, total and concurrent actor limits, correction/review budgets and independence requirements in the existing project setup record. Unsupported combinations remain pending rather than silently using another dispatcher. A settled composition is reused; each assignment still needs its concrete authorization.

These are responsibilities, not a compulsory sequence or a promise that every host can launch every role. Clear work can take a short path. More uncertainty may require questions or investigation first.

## What stays with a project

New installations keep shared project records under `.isswf/`. They describe plans, jobs, decisions, and selected factory version. Private local records are kept separately from files intended for Git.

Older projects may still use `.factory/`. Migration is explicit and preserves existing records; do not keep both as active state directories.

When installed and available, Engram is used to recover and save project context and Codegraph is used first to locate and understand code. Neither is required, and neither is the job database or a source of permissions.

## How an initiative is recorded

An initiative is one tracked piece of work, with a stable ID such as `I0042`. The coordinator writes its records as plain Markdown files in the project's state directory, so you can read them and Git keeps their history. Small tasks need no planner and no fixed bundle of files.

```text
<state>/
  initiatives/
    I0042/
      plan.md
      jobs/
        J001/
          brief-r1.md
          brief-r2.md
          A001.md
          V001.md
          delivery.md
        J002/
          brief-r1.md
```

| Record | What it holds |
| --- | --- |
| `plan.md` | One current plan per initiative, with one section per job: status, objective, dependencies, acceptance, blocker, next step and evidence. |
| `jobs/J001/` | A job, a small slice that delivers something you can verify. Its folder holds that job's records. |
| `brief-r1.md` | The curated brief of the job: what to do, the scope, the acceptance and the checks. When the criteria change, the new revision is `brief-r2.md` and the earlier one stays. |
| `A001.md` | An attempt record: what a worker did, checked and could not do. Written by the worker. |
| `V001.md` | A review record: the verdict and findings of one review round. Written by the reviewer, or by the coordinator when the reviewer has no file-writing tool. |
| `delivery.md` | A local summary of the delivered work, for the panel and for you. It does not publish anything. |

The templates that ship with isSWF, in its own `.factory/templates/`, define two more kinds of record, written only when needed: a correction inbox `C001.md` in the job folder, for a correction you send to a running coordinator, and a retrospective under `<state>/retrospectives/`. A job prepared from an issue also has an `intake.json`. Statuses are `pending`, `in-progress`, `blocked`, `awaiting-human` and `completed`; `isswf-status` reports `in-review` for a job whose attempts all have a review record, `ready` (ready to integrate) when the latest of those reviews passed, and a legacy plan that holds `in-review` still parses. The coordinator owns the plan and the briefs, a worker owns its attempt, a reviewer owns its review (the coordinator writes it down when the reviewer cannot), and you record acceptance in the plan through the coordinator. See [plans, records and evidence retention](../durable-work.md#project-records) and the [planning guidance](../../.agents/roles/references/planning.md).

## Opening issues from other repositories

While working in one repository you may find a bug, or an idea, that belongs elsewhere. The `isswf-issue` skill reports it without expanding the current assignment and without starting a fix. It first decides whether the finding belongs to your product or to the factory, using evidence and not the folder you ran it from, and checks the exact repository and your access. It looks for duplicates, removes private material, and requires the `needs-triage` label on every new issue. Without permission to publish, it hands you a draft. An issue asks for assessment; it does not approve implementation. A possible vulnerability is never published openly. See the [skill](../../.agents/skills/isswf-issue/SKILL.md) and [routing and publication](../../.agents/skills/isswf-issue/references/routing-and-publication.md).

## The initiatives panel

Claude Code has an optional initiatives panel, off by default, that shows the recorded work as cards. It reads your project's files and does not start agents; its optional AutoWakeUp switch, off by default, can schedule one prompt asking the coordinator to reconcile state. Turn it on with **Initiatives pane** for the `isswf` plugin in `/config`. It opens when the coordinator skill loads, and `/isswf-initiatives` reopens it. It has three tabs:

- **Initiatives.** A card per initiative with its jobs and review rounds. A record's border shows its result: green for a passed review or complete attempt, yellow for requested changes or partial work, red for failed, blocked or cancelled, and grey when it states none.
- **Files.** The initiative's plan, briefs and records as a tree, each readable as Markdown.
- **Agents.** The coordinator and one row per delegated role, with the number of runs and which skills and references they used.

A row under the title shows whether Engram and Codegraph are available in the session. The panel shows recorded work, not live proof of every process. Everything it does is described in [initiatives pane](installation.md#initiatives-pane).

## The director panel

Both hosts have an optional director panel, off by default, that lists every project in the [project inventory](projects.md#project-inventory): each project's open initiatives with their job counts, the next eligible job and the jobs that wait for the operator, and a stale project marked. Unopened initiatives count as open and are listed with their next eligible job. In Claude Code each project has its own coloured box, with what waits for you first and the blocked initiatives last; Pi shows plain lines. It also lists the newest five recorded director runs with their project, run id, host, start time and state, and marks a run whose last result ends with numbered questions as waiting for the operator. The mark goes away when a later run continues that one or answers its questions with `--follow-up`, and a run whose actions did not all run says so. A run whose process lives shows as running, and a finished one that the panel cannot check is not called finished. It only reads: it starts no run and changes nothing. In Claude Code turn it on with **Director pane** for the `isswf` plugin in `/config`; in Pi set `ISSWF_DIRECTOR_PANE=1` before starting Pi. It opens when the `isswf-director` skill loads, and `/isswf-director-pane` reopens it on either host. Everything it does is described under [director pane](installation.md#director-pane) and [director widget](installation.md#director-widget). For each project with three or more closed initiatives lacking their retrospective line, it shows one line with the count, the first three IDs and `+k` for the rest instead of one line each.

## Versions and updates

The Pi package, core, and plugin share a release version. Installing a newer package does not silently switch every project to it.

A project keeps the exact version selected for its work. Internal hashes identify that code; reinstalling the same prepared release does not create a different code revision. New work uses a new version only after the relevant project update. Previous jobs retain their original references.

See [installation and updates](installation.md) for the user flow and the [technical guide](../installation.md) for exact recovery commands.

## Current support

Pi is the reference execution host. Its isolated workers require the documented Linux tools, supported model access, and explicit authority for the job.

The Claude Code plugin provides its own entry points, and both hosts delegate through `isswf dispatch`. This does not establish feature parity with Pi. The new installation flow does not claim fresh live validation in Claude.

The repository's version number is not evidence of an npm publication or public marketplace availability.

The following limits remain important:

- The panel shows recorded work, not live verification of every process or GitHub change.
- Parallel work needs separate writers and available authorised capacity; this is not a machine-wide scheduler.
- Interrupted work must be inspected before retrying. Automatic resumption after every crash or restart is not promised.
- Model choices and call limits are explicit. An unavailable model does not permit an improvised substitute or extra spend.
- A checked change is not automatically accepted, published, or merged.
- Client projects and sensitive data require their own access and isolation checks.

## Does data leave my machine?

Project files are on your machine, but your coding assistant may send instructions and source content to its model provider. Authorised GitHub operations use the configured account. Optional integrations have their own data boundaries.

Keep credentials out of briefs, notes, and shared evidence.

## Where are the technical contracts?

Start with [inspect work](operations.md) for everyday commands. The detailed English agent resources below are implementation contracts; read them only when needed:

- [Installation, migration, and recovery](../installation.md).
- [Plans, records, and evidence retention](../durable-work.md).
- [Review selection](../../.agents/roles/references/review.md).
