# Possible future actions

[Home](../../README.md) · [Documentation](index.md) · [Español de España](../es/future-actions.md)

These are proposals, not implemented features, a delivery schedule, or permission to run jobs. Check the current code and agree scope before taking one on. Existing plans are records of decisions, not proof that every planned capability exists.

## Review quality

Build a reviewer regression set from defects a review missed and that were confirmed later, such as reverts or escaped platform failures. Each case keeps the exact candidate, the accepted brief and the confirmed defect. Rerun the reviewer profile on the set whenever its methodology, model or effort changes, and keep a change only when it finds more confirmed defects without more findings later marked wrong. Run it on known-clean candidates too, to count false alarms. The finding resolutions recorded in review reports supply the noise data.

Pilot formal verification for one high-risk invariant, after the empirical review mode (I0033). A candidate is "never change a project pin while a registered execution is active" in the launcher (`tools/isswf.mjs`), where crashes, retries and recovery can interleave in orders tests rarely reach. Model it with a model checker such as TLA+, show the check fails on a variant with the guard removed, and record which files and commit the model covers so drift is visible. Weigh the Java/TLC development dependency and the risk of the model drifting from the code before starting.

Let a target project declare numeric quality gates for changed code in its `REVIEW.md` or setup record: a complexity score such as CRAP, duplication, and differential mutation testing. The worker would run them before hand-off and the reviewer would check the results. Costs: new locked development dependencies, slow mutation runs with noise from equivalent mutants, and thresholds that can be gamed. Pilot on `tools/` first. Source: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) and [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Offer an optional refactor assignment after the tests pass, selected by the coordinator for larger features, with behavior pinned by the existing tests. Costs: an extra model call and code churn. It would never be a mandatory stage. Source: the same repositories.

## Gate tamper guard

Flag a writer's diff that touches the checks that judge it: `.github/workflows/`, `tooling/quality/`, the check and guard tools under `tools/`, or the hooks that run them. Such a change would require independent review or operator approval before integration. A second check would report weakened tests in a diff: skipped tests, removed assertions or deleted test files. Both read only the diff's paths and content. Source: a public agent-reliability playbook whose anti-patterns include agents editing tests or gate configuration.

## Policy-driven merge gate

Let a project write a merge policy in its setup record, for example "documentation, UI and bug fixes with tests may merge automatically; security, schemas and migrations need the operator". The default stays operator merge for everything. A deterministic tripwire reads the diff's paths first and always sends a change touching the project's protected paths, and the factory's own guards, workflows and checks, to the operator (see "Gate tamper guard"). The reviewer classifies what passes the tripwire against the policy, and automatic merge applies only while the measurable criterion of initiative I0081 J003 holds. Source: a public talk on reviewing AI code in a software factory, describing an LLM merge gate with a written policy and a deterministic tripwire.

## Formatting

Adopt `oxfmt` as the repository formatter and reformat the whole repository in one change. Run it only when no branch is open, so the reformat does not conflict with in-flight work, and check its stability first by running it twice over the same tree and confirming the second run changes no bytes, and by inspecting its output on representative files. Reformatting every file touches most of the history and can hide behavioral changes in review, so keep the reformat in its own change and run the full suite after it. Source: operator request 2026-12-06.
