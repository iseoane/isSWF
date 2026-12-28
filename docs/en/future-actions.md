# Possible future actions

[Home](../../README.md) · [Documentation](index.md) · [Español de España](../es/future-actions.md)

These are proposals, not implemented features, a delivery schedule, or permission to run jobs. Check the current code and agree scope before taking one on. Existing plans are records of decisions, not proof that every planned capability exists.

## Review quality

Repeat the exam of the reviewer whenever its methodology, model or effort changes. I0133 ran it on known cases, and I0135 on new ones, with four clean candidates and no false alarm. Their cases and scoring rules can be used again; nothing starts the exam by itself, and each round costs review calls that the operator approves.

Pilot formal verification for one high-risk invariant, after the empirical review mode (I0033). A candidate is "never change a project pin while a registered execution is active" in the launcher (`tools/isswf.mjs`), where crashes, retries and recovery can interleave in orders tests rarely reach. A model checker such as TLA+'s TLC does not read the code: it tries every order of steps in a small written model of the design and returns the sequence that breaks a rule. A bounded pilot would be:

1. Write the rules in plain language first, for the operator to read: the pin changes only when no lease exists and no tool child runs, and an operation never removes another operation's claim.
2. Model only the claim, the leases, the pin and the tool child, with two versions and a few concurrent `exec`, `migrate`, `rollback` and `recover` operations. Let a launcher crash between any two steps. Two concurrent `recover` runs are a good first scenario, because `recover` checks the existing claim but takes none of its own.
3. Run the checker, then break the model on purpose, for example by removing the idle check. If it does not complain, the model checks something else.
4. Reproduce any sequence it finds in the real launcher with a test that pauses or stops it at those steps. Until then it is a hypothesis about the design, not a defect.
5. Carry the same rules into tests of the real code, for example with generated operation sequences, because a correct model does not prove that the code follows it.

Record which files and commit the model covers so drift is visible. Keep the model and its Java/TLC dependency development-only, outside the package. Stop after this one invariant and extend it only if the pilot finds a real defect or a missing test. Source: Addy Osmani, [Testing for coding agents](https://addyo.substack.com/p/testing-for-coding-agents).

Let a target project declare numeric quality gates for changed code in its `REVIEW.md` or setup record: a complexity score such as CRAP, duplication, and differential mutation testing. The worker would run them before hand-off and the reviewer would check the results. Costs: new locked development dependencies, slow mutation runs with noise from equivalent mutants, and thresholds that can be gamed. Pilot on `tools/` first. Source: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) and [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Offer an optional refactor assignment after the tests pass, selected by the coordinator for larger features, with behavior pinned by the existing tests. Costs: an extra model call and code churn. It would never be a mandatory stage. Source: the same repositories.

## Cost of each run

Choose the worker's model and effort from the size and type of the job instead of one fixed value for each role. The brief already states both, so a table in `dispatch-selection.json` would be enough, without a model that classifies the task. Before building it, compare the recorded runs: whether XS and S jobs done with less effort or a cheaper model pass their first review as often as now. An unknown size keeps the role's value, and `Override:` still wins. Costs: more combinations to approve and measure, and a small job that is really hard starts with too little. Source: [docs/routing.md](https://github.com/infinitary-labs/infinitary-apps/blob/main/docs/routing.md) of Infinitary (a3225fb6), where the kind of work sets a level by fixed rules, and the level sets the model and the effort.

## Moved to initiatives

The gate tamper guard is I0108 J027, the reviewer's merge risk and its gate are I0108 J013-J016 (a merge policy written by the project in its setup record stays a future action), and the repository formatter is I0110.
