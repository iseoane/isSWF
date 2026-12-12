# Job brief

## Identity and authorization

- Job ID and brief revision: I0094 J012, r1
- Source issue or request: operator 2026-12-12, reviewer on Pi with gpt-6.2-sol high through isswf-pi-launch.
- Trusted authorization reference: operator conversation 2026-12-12, "cambia el reviewer a pi con gpt-6.2-sol high, para ello creo que isswf-pi-launch tiene soportar la delegacion en un reviewer en pi!", provider `openai-codex` and "Claude hasta J012" chosen in the same conversation, recorded in the plan's `## Decisions`.
- Request mode: initiative start.
- Repository and permitted side effects: `iseoane/isSWF`; worker: edits and commits on branch `i0094-j012` in its checkout only. Coordinator: push, PR to `main`, CI, merge after a passing review and green CI on the exact head.
- Current explicit start or other authorization source; bounded action scope and explicit overrides: initiative start; `.factory/dispatch-selection.json` change authorized by the operator for the reviewer entries only.
- Operation ownership: worker owns the implementation commits and its attempt record; coordinator owns Git remote, PR, CI and merge.
- Profile path and applicable skills: `.agents/roles/worker.md`; `isswf-security` considerations for the read-only boundary.
- Coordinator-assigned ID; do not reuse it: I0094-J012-r1
- Memory and index: Engram project `isswf`; Engram available: yes (coordinator); Codegraph available: yes (coordinator). The Pi child may not have either; report what it had.

## Objective

- Observable outcome: `node tools/isswf-pi-launch.mjs --agent isswf-reviewer --project <checkout> --task-file <task> --trace <trace>` runs the Pi reviewer profile (`.agents/hosts/pi/agents/isswf-reviewer.md`: read, grep, find, ls and the three git evidence tools) with `PI_SUBAGENT_EXTENSION_BINDINGS` set to a binding of the repository, base and candidate named by the task's review prompt lines (the lines `isswf-review-prepare` prints), so `isswf_git_identity`, `isswf_git_diff` and `isswf_git_content` answer for exactly that pair; the reviewer's selection is `openai-codex/gpt-6.2-sol`/`high` and Claude routes `isswf:isswf-reviewer` to `pi-launch`.
- Why this work is needed: the operator moves reviews to gpt-6.2-sol on Pi; the launcher today accepts only `isswf-researcher` and `isswf-worker` and strips the evidence binding, so a Pi reviewer would have unbound evidence tools.
- Size: M.

## Scope and acceptance

- Included paths or behavior: `tools/isswf-pi-launch.mjs` (`AGENTS`, usage, the binding built from the task's `base`, `candidate` and project lines in the format `tools/git-evidence-pi-extension.mjs` `captureBinding` reads; find the producer format in the existing Pi host code or tests); the dispatch guard path the launcher already calls must accept the reviewer prompt; `.factory/dispatch-selection.json` pi `isswf-reviewer` to `openai-codex/gpt-6.2-sol`/`high` and `routes.claude` entries `isswf:isswf-reviewer` and `isswf-reviewer` to `pi-launch`; the Claude host guide `.agents/hosts/claude-code.md` where pi-launch routes are described; tests in `tests/isswf-pi-launch.mjs`; docs `docs/en/operations.md` / `docs/es/operations.md` where the launcher is described.
- Explicit exclusions: the reviewer gets no write, edit or bash tool; no change to the worker or researcher launch; no other model selection changes.
- Acceptance criteria: plan J012 acceptance.
- Checks and expected evidence: `node tests/isswf-pi-launch.mjs .`; `node tests/isswf-dispatch-guard.mjs .`; `node tools/check-test-budgets.mjs` (raise a budget only with the measured count); `node tools/isswf-verify.mjs --project <checkout> --tier job`; `node tooling/quality/check-docs.mjs`; `git diff --check`. Record wall-clock time of each.
- Selected methods and required evidence: none.
- Methodology considered: isswf-tdd not selected: launcher tests already stub the Pi host; security boundary covered by asserting the reviewer's tool list and binding.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md` (code change).
- Required-resource consumption evidence: attempt record entry.

## Independent review

- Required: yes.
- Criteria: Standards: read-only reviewer, binding limited to the prompt's base and candidate, refusal before launch on a missing reference. Spec: plan J012 acceptance.
- Constraints: `isswf:isswf-reviewer` on its `claude` selection (`opus`/`medium`) until this job merges, read-only, exact candidate from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 506320c64c8a57b930710f4d91f80e1c625002f6
- Referenced input paths: `.factory/initiatives/I0094/plan.md`
- Grounding or prior evidence: `tools/isswf-pi-launch.mjs` lines 15-17 (`AGENTS`), 107 (selection), 126 (binding stripped from the child env); `tools/git-evidence-pi-extension.mjs` lines 10-16; `pi --list-models` lists `openai-codex gpt-6.2-sol`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `<isswf.worktreeRoot>/i0094-j012`, branch `i0094-j012`.
- Coordinator owns the plan and this brief. The worker owns its attempt record `A001.md`.

## Execution and checkpoints

- Requested model and effort: worker on its `pi` selection through `tools/isswf-pi-launch.mjs` (standing operator authorization, `.factory/project-setup.md`).
- Checkpoint cadence or stopping point: commit the candidate, fill the attempt record, stop.
- Delivery destination: `iseoane/isSWF`, base `main`, branch `i0094-j012`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per round, three review rounds, two correction cycles.
- Commit policy: commits authorized on the branch only. No push.
- Concrete wait: none.
- Integration decision: covered by the initiative start once review passes and CI is green on the exact head.
