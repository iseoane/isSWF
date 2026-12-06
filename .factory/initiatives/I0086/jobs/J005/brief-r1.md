# Job brief J005 / r1

## Identity and authorization

- Source: I0086 plan, J005; proposal P5 of .factory/retrospectives/2026-12-06-session-close.md (open I0082 J003 V001 S3).
- Authorization: operator 2026-12-06 approved the reserved diff in `.agents/roles/planner.md` and `.agents/roles/retrospective.md` and chose "Aprobar y alinear todo": align every place that still says a retrospective runs after each completed feature or bug. The coordinator writes the change itself, pushes, opens the PR and merges after a passing review and green CI.
- Target base: origin/main c6ae50a9307871598ac28c076e4d8f1c21837451.
- Size: S (wording in 12 files plus one test map; verification is the docs check, the coordinator-split test and a review of meaning). Correction budget: 2 cycles.
- Risk: LOW.
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

Every rule, guide and template states one retrospective trigger: proposed in one line at initiative close and run only after the operator accepts, or run at an explicit session close or on operator request. Planner sizes include XS.

## Scope

- In: the two reserved role files, the retrospective procedure reference, coordinator SKILL.md and review-dispatch.md, both isswf-retrospective SKILL.md copies, the retrospective template, docs/en|es reference.md and workflow.html, tests/coordinator-split.mjs.
- Out: historical records and retrospectives.

## Checks

- node tests/coordinator-split.mjs ., node tooling/quality/check-docs.mjs, git diff --check, job-tier verify.
