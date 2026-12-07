# Job brief J007 / r1

## Identity and authorization

- Source: I0076 plan, J007; operator 2026-12-07 ("pues nada coordinador te quedas al frente para cerrar la I0076", "No podemos atacar más cosas en paralel??").
- Authorization: the I0076 start grants this job and its merge into `initiative/I0076` after a passing review and green checks. No REVIEW.md, grant or authority code, feature-delivery.md or release-procedure change.
- Target base: `initiative/I0076` at 005108aef76b75a7ae3a4e3c493b7399546c9c32. J006 runs in parallel and may add a director rule; the coordinator carries it into the split at integration.
- Risk: MEDIUM. A rule moved to a reference that an activation never opens stops applying.

## Objective

See the J007 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In:
  - `.agents/skills/isswf-director/SKILL.md` (about 1,130 words) becomes a backbone plus `references/*.md` loaded on demand, following the I0080 pattern ([design map](../../../I0080/jobs/J001/design-map.md) section 1; the coordinator split at `.agents/skills/isswf-coordinator/`). The backbone keeps what every activation needs (showing the portfolio, authority and stop rules, untrusted-text rules) and a "Before X, read `references/<name>.md`" line at each stage; the hand-a-task-over procedure (launch, follow-up, continue, status) is the expected reference. Decide the exact cut from the text and say why in the attempt.
  - Move text, do not rewrite rules, except linking sentences.
  - A rule-preservation check like I0080 J002's: a test that fails if a rule sentence of the pre-split skill is missing from backbone plus references; register it as the I0080 one is registered (`.factory/verification.json` covers, `tooling/quality/test-budgets.json`).
  - Tests and host checks that read the director SKILL.md (for example `tests/host-portability.mjs`, the thin `skills/isswf-director/SKILL.md` wrapper limit) keep passing; packaging ships the new references (verify `tools/factory-package.mjs`, `tools/build-release.mjs`).
  - Measure words loaded per activation before and after, as I0080 J001 did, and report it in the attempt.
- Out: director tool or pane code; the coordinator skill; new rules.

## Methodology

- isswf-writing (agent instructions). TDD for the preservation check: RED commit, then GREEN.

## Checks

- The new preservation test, `node tests/host-portability.mjs .`, `node tests/isswf-director.mjs .`, packaging tests that list skill files, `node tooling/quality/check-docs.mjs`, `git diff --check`; record wall-clock times.

## Review

- One independent review (Standards and Spec); delta reviews for corrections.
