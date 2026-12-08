# Job brief J007 / r1

## Identity and authorization

- Source: I0093 coordinator friction 2026-12-08: a correction the coordinator applies itself needs an attempt record, but `isswf-record-new create --role coordinator` is refused (`invalid-role`), so the coordinator records it as `worker`; the `Review round:` line and the delta review that must follow are learned from tool refusals and reviewer findings. Operator 2026-12-08: add as an I0093 job.
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW.
- Target base: `main`; checkpoint is the main commit that adds this brief.
- Size: S

## Objective

See the J007 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `isswf-record-new create --kind attempt --role coordinator` accepted (profile path `.agents/skills/isswf-coordinator/SKILL.md` or the existing coordinator profile if one exists; check how other tools read the role, e.g. the snapshot and record check), with `--round` filled when given; a short section in the coordinator's records or review-dispatch reference that states the inline-correction sequence: record A (role coordinator, `Review round: N`), commit, delta review of the correction, record V, then integration. Tests; docs en/es where the roles are listed.
- Out: `.agents/roles/*.md` at the top level (operator-reserved); grant rules.

## Checks

- TDD where behavior changes. Focused record-new and record-check tests, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
