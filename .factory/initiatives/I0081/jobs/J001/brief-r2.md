# Job brief J001 / r2

## Identity and authorization

- Source: operator chat 2026-12-06 ("el j001 de Linux lo haría"); Windows part moved to I0088.
- Authorization: implement and run on Linux within I0081; merge into initiative/I0081 after a passing review. No remote issue creation, no installation, no network beyond what the existing host CLIs already do.
- Target base: 2c89fa87b0efe44bdb97608d7cc15c63daff5b1f (initiative/I0081).
- Size: M (new runner, journey map and tests).

## Objective

See the J001 entry and acceptance in [plan.md](../../plan.md). Build a dogfooding loop, following isswf-e2e, that walks isSWF's own user journeys from a disposable project on Linux and turns each failure into a local issue draft.

## Scope

- In:
  - A runner (one entry, explicit start only: no hook, schedule or CI trigger) that creates a disposable project and runs at least these journeys through the real entry points documented in docs/en: setup of a new project, status read-back (isswf-status), and coordinator start per host.
  - Deterministic journeys (setup, status) run without provider calls and get a portable test that CI may run.
  - Host journeys (coordinator start on Pi and on Claude Code, source checkout loaded as docs/en/development.md says, never the installed release, never global host registration) are opt-in by flag because they cost tokens; a missing host CLI or capability is reported by name, not failed silently.
  - Each failed journey writes an issue draft following isswf-issue (title, evidence, needs-triage label, reproduction) to a local output directory; it never calls gh or a tracker.
  - A journey map (README beside the runner or a section in the existing development guide, en and es mirrored) naming each journey, preconditions, expected result and coverage limits.
- Out: Windows execution (I0088); creating real issues; scheduling; other jobs' scope; policy changes.

## Methodology considered

- isswf-e2e: selected (journeys, isolation, CLI driver).
- isswf-tdd: selected for the runner's own logic (draft writing, missing-host reporting).
- isswf-writing: selected for the journey map and guides.

## Checks

- Focused tests for the runner, `node tooling/quality/check-docs.mjs`, `git diff --check`, `node tools/check-test-budgets.mjs .` when tests change, job-tier verify (`node tools/isswf-verify.mjs --project $PWD --tier job`).
- One observed run of the deterministic journeys and one opt-in host run on Linux, with results in the attempt report.
