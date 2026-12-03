# I0078: Per-project "show me your work" evidence

Type: enhancement

## Objective and authority

Let a project choose, at setup, whether its workers must attach observable artifacts (failing then passing test output, before/after screenshots or video, traces) as evidence, instead of the factory imposing it by default. Source: poteto, "Loops You Can Trust". Operator request 2026-12-03 ("debería ser decisión del proyecto"; "más que a futuro mételo ya en una iniciativa"). Plan only; dispatch needs the operator's start.

## Decisions

- Off by default; a project opts in during setup or by revising its setup record.
- Pending operator decision before J001 starts: which artifact kinds the setup question offers (for example tests only, UI screenshots/video, performance traces).

## J001

- Status: pending
- Objective: Setup records a project's artifact-evidence choice, and the worker and reviewer apply it only when the project opted in.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: Operator chooses the offered artifact kinds.
- Next step: Answer the decision, then start J001 on the operator's go.

### Acceptance

- `isswf-setup` asks the question and records the answer in the project setup record; existing projects keep the default (off) until they opt in.
- With the option on, the worker profile requires the selected artifacts in the attempt record and the reviewer checks they exist; with it off, nothing changes.
- English and Spanish guides describe the option; checks pass on Linux and Windows for Pi and Claude Code.

### Evidence

- None.
