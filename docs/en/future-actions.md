# Possible future actions

[Home](../../README.md) · [Documentation](index.md) · [Español de España](../es/future-actions.md)

These are proposals, not implemented features, a delivery schedule, or permission to run jobs. Check the current code and agree scope before taking one on. Existing plans are records of decisions, not proof that every planned capability exists.

## Review quality

Build a reviewer regression set from defects a review missed and that were confirmed later, such as reverts or escaped platform failures. Each case keeps the exact candidate, the accepted brief and the confirmed defect. Rerun the reviewer profile on the set whenever its methodology, model or effort changes, and keep a change only when it finds more confirmed defects without more findings later marked wrong. Run it on known-clean candidates too, to count false alarms. The finding resolutions recorded in review reports supply the noise data.

Pilot formal verification for one high-risk invariant, after the empirical review mode (I0033). A candidate is "never change a project pin while a registered execution is active" in the launcher (`tools/isswf.mjs`), where crashes, retries and recovery can interleave in orders tests rarely reach. Model it with a model checker such as TLA+, show the check fails on a variant with the guard removed, and record which files and commit the model covers so drift is visible. Weigh the Java/TLC development dependency and the risk of the model drifting from the code before starting.

Let a target project declare numeric quality gates for changed code in its `REVIEW.md` or setup record: a complexity score such as CRAP, duplication, and differential mutation testing. The worker would run them before hand-off and the reviewer would check the results. Costs: new locked development dependencies, slow mutation runs with noise from equivalent mutants, and thresholds that can be gamed. Pilot on `tools/` first. Source: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) and [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Offer an optional refactor assignment after the tests pass, selected by the coordinator for larger features, with behavior pinned by the existing tests. Costs: an extra model call and code churn. It would never be a mandatory stage. Source: the same repositories.

## Coordinator structure

Split the coordinator skill into a short backbone and per-stage references. Today `.agents/skills/isswf-coordinator/SKILL.md` holds about 7,800 words in one file, and every activation loads all of it even when only one stage is in play. The backbone would keep the stage sequence, authorization boundaries and pre-dispatch refusal conditions, which must always apply, and link one reference per stage: choosing a path and methodology, preparing the brief, dispatch and parallel jobs, review, and reporting and delivery. Measure before and after: words loaded per activation and whether checked rules are still followed. Risk: a rule moved into a reference that a stage never opens stops being applied.

## Self-improving loops

Run a dogfooding loop: agents walk isSWF's own user journeys in Pi and Claude Code, on Linux and Windows, with `isswf-e2e`, and open issues with `needs-triage` through `isswf-issue` when a journey fails. Add a friction channel so an agent can report what cost it effort at the moment it happens, instead of only at a retrospective. Neither grants dispatch, merge or release.

Widen delegated acceptance only against a measurable criterion: the escaped-defect rate, from the reviewer regression set and recorded misses, stays under an agreed threshold for N jobs, and rollback has been exercised. Keep a human gate for changes to the factory's own guards, checks and authorization rules, since agents merging those could weaken what supervises them. Source: an external report of agents merging straight to main with end-to-end validation, dogfooding and agent-run rollback; it gave no defect data.

## Retrospective as a learning loop

Today the retrospective runs only when the operator asks for it: this repository holds two retrospective records for more than seventy initiatives, and its proposals stay as drafts nobody revisits. Make it feed the factory's own improvement:

- Detect misses mechanically. A red CI run on a reviewed candidate, a revert or a commit no review covered can be found from Git and CI data, so a check can record them instead of relying on the coordinator remembering.
- Close the loop. Each accepted proposal keeps the check that shows whether it helped, and the next retrospective reruns it; when the same kind of miss recurs, the change is reopened.
- Have the coordinator propose a short retrospective at each initiative close, without making it mandatory.
- Keep one cumulative friction ledger with the count and sources of each problem, so a proposal comes from repetition rather than from one event. Feed it from the agent friction channel, and feed confirmed misses to the reviewer regression set.
- Aggregate per-job measures already in the records: correction rounds, estimated against actual size, check times and uninspected review parts.

Start with mechanical miss detection and the closed loop.

## Gate tamper guard

Flag a writer's diff that touches the checks that judge it: `.github/workflows/`, `tooling/quality/`, the check and guard tools under `tools/`, or the hooks that run them. Such a change would require independent review or operator approval before integration. A second check would report weakened tests in a diff: skipped tests, removed assertions or deleted test files. Both read only the diff's paths and content. Source: a public agent-reliability playbook whose anti-patterns include agents editing tests or gate configuration.

## Policy-driven merge gate

Let a project write a merge policy in its setup record, for example "documentation, UI and bug fixes with tests may merge automatically; security, schemas and migrations need the operator". The default stays operator merge for everything. A deterministic tripwire reads the diff's paths first and always sends a change touching the project's protected paths, and the factory's own guards, workflows and checks, to the operator (see "Gate tamper guard"). The reviewer classifies what passes the tripwire against the policy, and automatic merge applies only while the measurable criterion in "Self-improving loops" holds. Source: a public talk on reviewing AI code in a software factory, describing an LLM merge gate with a written policy and a deterministic tripwire.
