# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J010, r3
- Source issue or request: operator 2026-12-12, CI shows a failed identities check on every pull request.
- Trusted authorization reference: operator conversation 2026-12-12, "si porque veo que es reiterativo lo de CI!" (job), and 2026-12-12 answer "Retirar el auto-cierre" (remove the auto-close workflow, keep the setting unchanged), and 2026-12-12 answer "Login en Identity guard" (V002 F1: check the opener login in the required Identity guard), recorded in the plan's `
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; edits and commits on branch `i0094-j010-r2` only. Coordinator: read-only GitHub API queries for diagnosis, push, PR to `main`, CI, merge after a passing review and green CI on the exact head. No change to repository or account settings without asking the operator.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; `.github/workflows/` is in scope for this job only.
- Operation ownership: coordinator diagnoses and owns Git remote, PR, CI and merge; worker owns implementation commits and its attempt record.
- Profile path and applicable skills: coordinator (XS-style removal approved by the operator); `isswf-security` (trust boundary: no `pull_request_target` remains; the login check runs the base checker under the read-only `pull_request` token); `isswf-writing` (two development guides are revised).
- Coordinator-assigned ID; do not reuse it: I0094-J010-r3
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator).

## Objective

- Observable outcome: no workflow uses `pull_request_target`; `.github/workflows/identities-pr.yml` and the probe are removed; the required Identity guard job in `.github/workflows/quality.yml` also checks, on a pull request, the opener login with the base revision's `tools/check-identities.mjs --login`, so a pull request opened by a login that is not allowed cannot merge; the development guides (en/es) describe this and that nothing closes the pull request automatically.
- Why this work is needed: cause found (A001 plus probe run 49025982505): GitHub restricts `pull_request_target` on public repositories by default and every such run ends in `startup_failure`. The operator chose not to enable the event; the required Identity guard check already blocks merging.
- Size: S.

## Scope and acceptance

- Included paths or behavior: delete `.github/workflows/identities-pr.yml` and `.github/workflows/identities-target-probe.yml`; add the opener-login check to the Identity guard job of `.github/workflows/quality.yml` (pull_request event only); edit the identities paragraph in `docs/en/development.md` and `docs/es/development.md`.
- Explicit exclusions: no repository or account setting change; `tools/check-identities.mjs` stays unchanged; the Identity guard keeps using the base revision's checker and allowlist and never runs pull request code with a write token.
- Acceptance criteria: plan J010 acceptance (r3).
- Checks and expected evidence: `node tooling/quality/check-docs.mjs`; `git diff --check`; `grep -r pull_request_target .github` returns nothing; CI on the PR shows no `startup_failure` run. Record wall-clock time of each.
- Selected methods and required evidence: isswf-debug completed in A001 and the probe run; no further method.
- Methodology considered: isswf-tdd not selected: workflow behavior is verified by the real run.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`.
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: `pull_request_target` safety kept (no PR code checked out or run). Spec: plan J010 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `pi` selection through `tools/isswf-pi-launch.mjs`, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 3; V001, V002.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): bb53461588874d8f7295cc16f41e0160baa8e94f
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: A001, A002, V002 F1; probe run 49025982505 annotation: GitHub restricts `pull_request_target` on public repositories by default.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j010-r2`, branch `i0094-j010-r2`.
- Coordinator owns the plan and this brief. The coordinator owns attempt record `A002.md`.

## Execution and checkpoints

- Requested model and effort: coordinator implements (removal plus one docs clause); reviewer on Pi.
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j010-r2`.
- Finite cumulative actor/correction-call and cost limits: no worker launch; review round 3 remains; two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
