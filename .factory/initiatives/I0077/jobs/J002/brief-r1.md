# Job brief J002 / r1

## Identity and authorization

- Source: I0077 J001 research recommendations J-A and J-C (jobs/J001/research-report.md, "Recommendation"); J004 is folded into this job.
- Authorization: operator 2026-12-07 ("asi esta bien primero 77 y luego 76") starts I0077 under the initiative-branch flow; merge into `initiative/I0077` after a passing review and a job-tier stamp. Risk LOW (coordinator prose and template only).
- Target base: e71c087d6b9a50bbca8c0fd73c3b4ac7d6c1d9f2 (main).
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes.

## Objective

See the J002 entry and acceptance in [plan.md](../../plan.md), including the acceptance folded from J004. Size S: prose in one skill reference, the skill's §1 and one template.

## Scope

- In:
  - `.agents/skills/isswf-coordinator/references/brief.md` (brief contents, Brief ready) and `.factory/templates/job-brief.md` ("Grounding or prior evidence" at :47, and a "Pending decisions" field): every acceptance assumption that depends on current code or Git behaviour cites the `path:line` read, or is listed under Pending decisions.
  - `.agents/skills/isswf-coordinator/references/planning.md:13-15` ("Reclassify after research"): open decisions surfaced by research or a probe are batched to the operator, each with a recommended option, before a writer is dispatched.
  - `.agents/skills/isswf-coordinator/SKILL.md:32` (the `awaiting-human` sentence) or the reference it points to: whenever the coordinator asks the operator a question, it records the exact question, the options and the answer in the plan `## Decisions` or the job's brief, even when answered in the same turn.
  - Any packaged copy or test that mirrors these texts (find with grep; for example tests asserting coordinator skill wording).
- Out: `.agents/roles/*.md`, REVIEW.md, feature-delivery.md (operator-reserved); dispatch guard code (J003 done); new tools or checks.

## Methodology considered

- isswf-writing: selected (agent instructions; keep sentences short, one rule each, no duplication across skill and references).
- isswf-tdd: not selected: prose-only change; run existing wording tests if any.

## Review

- Mode: one independent review (Standards and Spec); delta reviews for corrections. Stop after two correction cycles and report.

## Checks

- `node tooling/quality/check-docs.mjs`, `git diff --check`, focused tests that read the changed files (grep `tests/` for their paths), job-tier verify.
