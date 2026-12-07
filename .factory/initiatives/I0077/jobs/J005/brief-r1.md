# Job brief J005 / r1

## Identity and authorization

- Source: operator 2026-12-07 ("ok", after the coordinator proposed moving the no-technical-debt and coordinator-as-writer memories into the factory).
- Authorization: under the I0077 start (operator 2026-12-07); merge into `initiative/I0077` after a passing review and a job-tier stamp. Risk LOW (coordinator prose).
- Target base: ee6db8c669e1f0cb1103f76b7ef61bed5ef87e6b (initiative/I0077 tip; J002 is in review on a disjoint set of files, so J005 runs in parallel)
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See the J005 entry and acceptance in [plan.md](../../plan.md). Size S: two rules in coordinator prose.

## Scope

- In:
  - Finding resolutions: `.agents/roles/references/review-convergence.md` (round and resolution guidance, :33) and the coordinator reference that records resolutions (`.agents/skills/isswf-coordinator/references/review-dispatch.md` or `records.md`); keep `.agents/roles/references/review.md:106` (likelihood, extremely unlikely cases) consistent.
  - Coordinator as writer: `.agents/skills/isswf-coordinator/references/dispatch.md` (the coordinator "can do authorized work directly" sentence is at `SKILL.md:126`).
  - `docs/en|es` only if a guide states the opposite.
- Out: `.agents/roles/*.md` (operator-reserved), REVIEW.md, feature-delivery.md; tools and checks (the rules are judgment, not mechanically checkable).
- Pending decisions: None (operator chose factory default).

## Methodology considered

- isswf-writing: selected (agent instructions; one home per rule).
- isswf-tdd: not selected: prose only.

## Review

- Mode: one independent review (Standards and Spec); delta reviews for corrections. Stop after two correction cycles and report.

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`, tests that read the changed files, job-tier verify.
