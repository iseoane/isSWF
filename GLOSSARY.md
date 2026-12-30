# isSWF language

[Español de España](GLOSSARY.es.md)

Terms for discussing the product, its work, and its deliveries. Use the same language in issues, briefs, and reviews. This is vocabulary, not an execution contract or a feature list.

## Language

**Software factory**:
isSWF as a whole: an AI-assisted factory where agents execute and people decide. It is a governance framework for agentic software development that splits work into small, reviewable assignments, selects verification by risk and requires verifiable evidence; the operator keeps product and integration decisions.
_Avoid_: pipeline, which implies fixed mandatory stages; autonomous factory, which implies work starts or merges without the operator.

**Operator**:
The person who sets priorities, authorises assignments, and accepts deliveries.
_Avoid_: customer when referring to the person directing the factory.

**Coordinator**:
The role responsible for project context, procedure selection, and supervision of delegated jobs.
_Avoid_: boss, manager, orchestrator as alternative names for this role.

**Director**:
The role that shows the operator every isSWF project on the machine, with its initiatives and what awaits a decision. It shows read-only and grants no authority; on the operator's explicit request it can hand one granted task to a project's coordinator, which runs as its own headless session under that project's own rules and guards (the I0070/J003 live runs on Windows saw the project's command guard act in that session on both hosts; other guards and hooks were not exercised). It never works in a project itself, and each project keeps its own coordinator.
_Avoid_: manager, boss or orchestrator as alternative names for this role; it is not a second coordinator.

**Assignment**:
An authorised objective with scope and success criteria that may require one or more jobs.

**Job**:
A bounded execution unit with its own brief, dependencies, result, and checks.
_Avoid_: session when referring to a job.

**Ready to integrate**:
The state of a job (`ready`) whose latest review passed and covers its last attempt, and that is not merged yet. `isswf-status` and the initiatives pane derive it from the job's records; nobody writes it into a plan.
_Avoid_: done or completed for a job that is not merged; in progress for reviewed work that only waits for integration.

**Job size**:
A job's XS, S, M or L class, chosen by the cost of verifying the change: XS is a change to one file of about 20 lines that changes no contract, permission or record format, S one flow, M two or three related flows or one well-bounded special risk, and L anything else. See the [planning guidance](.agents/roles/references/planning.md#size-units-by-verification-cost).
_Avoid_: effort or complexity as names for the size, which verification cost sets.

**Slice**:
A bounded functional unit that delivers complete, independently verifiable behaviour. A job may cover several slices; an assignment may require several jobs.
_Avoid_: layer as the unit of feature delivery.

**Brief**:
A job's contract: objective, scope, context, constraints, and success criteria.

**Grounding**:
Checking an assignment against the code and relevant sources before acting on it.
_Avoid_: research when implying that an extra researcher is always required.

**Worker**:
An agent responsible for executing a job within its brief using relevant skills.
_Avoid_: implementer when the job is research or another task without code changes.

**Reviewer**:
An agent with independent context who assesses a candidate against explicit criteria and returns findings or a verdict.

**Candidate**:
The exact version of a delivery being checked, reviewed, or accepted.

**Evidence**:
An observed result attributable to a specific candidate or context that supports a claim.
_Avoid_: PASS without stating what was checked.

**Verification mode**:
How a candidate is checked: mechanical, empirical, semantic or combined. Mechanical (plain word: deterministic) checks the output of a fixed procedure, such as bytes, hashes and links. Empirical observes each acceptance criterion by running tests or journeys on the exact candidate, each shown able to fail. Semantic is a reviewer's judgment of what execution cannot establish. Combined judges a changed procedure semantically and verifies its output mechanically or empirically.
_Avoid_: review as a synonym for every mode, because only the semantic mode needs a reviewer to read the change.

**RED commit**:
A test-only commit whose focused behavioral test fails because the requested behavior is missing; it precedes the separate GREEN production-fix commit when a brief selects TDD.

**Property test**:
A test that generates many inputs from a fixed seed and checks that one rule holds for all of them. It tests only the forms its generator writes.
_Avoid_: random test, because the seed makes each run the same.

**Technical closure**:
The condition of a delivery that meets its assignment and required checks without open blocking findings.
_Avoid_: done when acceptance or integration is still missing.

**Acceptance**:
The operator's decision to accept a specific delivery as fulfilling the assignment.
_Avoid_: merge as a synonym for acceptance.

**Blocker**:
An identified condition that prevents a job from progressing until resolved.

**Work session**:
A set of activities that the operator explicitly bounds and closes to review results and outstanding work.
_Avoid_: conversation or process as synonyms for a work session.

**Retrospective**:
Analysis of an initiative's or session's evidence to propose improvements to the project or factory.

**Effect check**:
The command, record query or observation, with the result that would count as helped, that shows whether an accepted improvement helped; the next retrospective reruns it while it is open.

**Miss**:
A defect that passed review and local checks and was found later, such as a CI failure on a reviewed candidate, a revert, a commit no review covered, or a false pass.
_Avoid_: failure as the name of this recorded defect, because it also names check results.

**Interview**:
An opt-in exchange in which an agent asks the operator one question at a time, each with a recommended answer, until the specification leaves nothing to presume, infer or decide. Answers are recorded as confirmed by the operator; points left open when the operator stops it are recorded as assumptions. It is for large or unclear work, or when the operator asks; it is not the short message of **Before the start**.
_Avoid_: questionnaire when implying a fixed list or count of questions.

**Before the start**:
The plan section that keeps what the coordinator told the operator in one message before the first brief of an initiative: up to four questions with their answers, the assumptions, or the operator's words that they want no questions. The commit guard refuses that brief without it, and cannot tell whether a question is good or an assumption is missing.

**Selection file**:
The project-local `dispatch-selection.json` that records, one entry per host and agent, the model and effort approved for each isSWF role agent. The dispatch guard compares a delegation against it; an `Override:` line in one prompt replaces an entry for that call only. In automatic mode, a table in the same file gives the worker and the reviewer of a job their host, model and effort by its size or because it is a hard job.
_Avoid_: model table or routing file; it holds no fallback order and is not the legacy `models.json`.

**Dispatch guard**:
The host check that refuses a delegation to an isSWF role agent before the child starts when it fails the pre-dispatch conditions. Passing it is not an authorization.

**Project inventory**:
The per-user file, outside any repository, in which `isswf-setup` records each project on this machine that has an isSWF setup, with its state directory and the version each host recorded. `tools/isswf-projects.mjs list` reads it and marks it incomplete: projects set up before it existed are not listed.
_Avoid_: project registry or discovery; it lists only what setup recorded and grants nothing.

**Review handoff**:
The exact `base..candidate` diff file, its byte count and SHA-256, and the `isswf.handoff/1` envelope that `tools/isswf-handoff.mjs review` writes for a reviewer without bound git-evidence tools. The dispatch guard checks them before a reviewer starts; checking them grants nothing.
_Avoid_: session handoff (a different, unbuilt mode) or the compact handoff that closes a functional unit.

**Start recipe**:
The operator-approved section of `project-setup.md` that says how to start the project's application, tell that it is ready, check it and stop it. A brief that carries it covers only those commands.
_Avoid_: treating a start command found in the repository as permission to run it.
