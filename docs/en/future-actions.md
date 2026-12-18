# Possible future actions

[Home](../../README.md) · [Documentation](index.md) · [Español de España](../es/future-actions.md)

These are proposals, not implemented features, a delivery schedule, or permission to run jobs. Check the current code and agree scope before taking one on. Existing plans are records of decisions, not proof that every planned capability exists.

## Review quality

Detecting escaped defects and measuring risk levels against them is now I0108 J017 and J020. Still open: rerun the reviewer profile on the confirmed cases whenever its methodology, model or effort changes, and run it on known-clean candidates to count false alarms.

Pilot formal verification for one high-risk invariant, after the empirical review mode (I0033). A candidate is "never change a project pin while a registered execution is active" in the launcher (`tools/isswf.mjs`), where crashes, retries and recovery can interleave in orders tests rarely reach. Model it with a model checker such as TLA+, show the check fails on a variant with the guard removed, and record which files and commit the model covers so drift is visible. Weigh the Java/TLC development dependency and the risk of the model drifting from the code before starting.

Let a target project declare numeric quality gates for changed code in its `REVIEW.md` or setup record: a complexity score such as CRAP, duplication, and differential mutation testing. The worker would run them before hand-off and the reviewer would check the results. Costs: new locked development dependencies, slow mutation runs with noise from equivalent mutants, and thresholds that can be gamed. Pilot on `tools/` first. Source: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) and [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Offer an optional refactor assignment after the tests pass, selected by the coordinator for larger features, with behavior pinned by the existing tests. Costs: an extra model call and code churn. It would never be a mandatory stage. Source: the same repositories.

## Moved to initiatives

The gate tamper guard is I0108 J027, the reviewer's merge risk and its gate are I0108 J013-J016 (a merge policy written by the project in its setup record stays a future action), and the repository formatter is I0110.
