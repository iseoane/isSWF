# Job brief

## Identity and authorization

- Job ID and brief revision: I0130 J005, r1
- Source issue or request: `.factory/initiatives/I0130/plan.md`, J005, and the proposals P1 and P2 of `.factory/retrospectives/2026-12-25-i0129.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0130-j005-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator implements this job itself, because it is small, and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the messages of the tool, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0130-J005-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a reviewer learns how much of a file one call of the bound `content` tool can return before it loses a call, and the impact map of a brief includes the texts that quote what the job changes.
- Why this work is needed: the I0129 retrospective measured calls of reviewers that were refused with "Use a smaller bound or chunk.", which names no number and no argument of the tool. It also found guides that quoted a changed value and that no brief had listed.
- Size: S.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `tools/git-evidence-mcp.mjs:49`: the description of `content`, which a model reads before its first call. `tools/git-evidence-mcp.mjs:84`: the refusal over the limits of 98,304 bytes and 50,000 characters. `tools/git-evidence-mcp.mjs:95` cuts a message at 240 characters.
  - `tools/git-evidence.mjs:313` and `:342`: the reason `content-output-limit` for a file over 65,536 bytes that is read whole. Reviews V001 and V002 of J003 met it, and it names no argument either. `tools/git-evidence-invoke.mjs` builds the tool result from it for both hosts; `tools/git-evidence-pi-extension.mjs` describes the tool for Pi.
  - `tools/isswf-run-waste-core.mjs:61` recognizes the refusals by their first words, "Result exceeds the display bound" and the JSON with `output-limit`. They stay, and so does the reason, which `tests/git-content.mjs:287` expects.
  - `tests/git-evidence-mcp.mjs:713` expects "display bound" and no bytes of the file in the refusal.
  - Texts that describe the limits: `docs/en/installation.md:265` and its mirror, `.agents/hosts/bound-review-evidence.md:20`.
  - The rule of the brief: `.agents/skills/isswf-coordinator/references/brief.md:23` and `.factory/templates/job-brief.md:25`. The commit guard checks only that the field is there and not empty.
- Included paths or behavior:
  - The description of `content` states the limit of 50,000 characters and a `length` that fits for any file. 32,000 bytes fit also as base64, which a slice gets when it cuts a character of several bytes, with room for the metadata.
  - The refusal gives the size of the result and the limits, and for `content` it says to read the file in parts with `offset` and `length`. It fits in 240 characters.
  - The result for `content-output-limit` keeps its JSON and adds the same advice as a second text, on both hosts.
  - The brief's rule and its template say that the consumers include instructions and guides that quote a changed field, value or message, and to search for the quoted text.
- Explicit exclusions: the limits do not change. The server returns no partial result by itself, because a cut result could pass for a whole one. The commit guard does not judge the contents of the impact map: whether a text quotes a change is a judgment.

- Acceptance criteria:
  1. The description of the tool states the limit and a `length` that fits.
  2. A refusal over the display limit gives the size, the limits and the way to read the file in parts; a refusal with `content-output-limit` gives the same way on both hosts; and a call with that `length` works for text and for bytes that are not UTF-8.
  3. The brief's rule and the template name the texts that quote a change.
  4. It works in a project of another kind, with a case in `tests/isswf-foreign-projects.mjs`.
  5. The guides in both languages and the changelog agree with it.
- Checks and expected evidence: all exit 0.
  - `node tests/git-evidence-mcp.mjs .`
  - `node tests/git-content.mjs .`
  - `node tests/git-evidence-pi.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/isswf-run-waste.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the advice and the safe length have one source, which both hosts use.
- Selected methods and required evidence:
  - isswf-tdd: a failing test commit before the code, with the observed failure.
  - isswf-writing: a model can act on the message without another source.
- Methodology considered:
  - isswf-writing: selected: guides, a skill reference and a template change.
  - isswf-interview: not selected: the operator accepted both proposals (Decisions 2026-12-25).
  - researcher: not selected: the retrospective has the evidence.
  - planner: not selected: one small job.
  - design principles: not selected: no data shape or contract changes.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: the safe length needs a case at its limit for text and for other bytes.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the server has cheap tests with a real client.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: the tool returns the same bytes and refuses the same calls.
  - isswf-performance: not selected: no slowness is involved.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1, 2 and 4. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a file for which the stated `length` does not fit, and for a text that still gives the old advice.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 323978a33f0db391dbd4c3ab1d58a15f82c3414b
- Referenced input paths: `.factory/initiatives/I0130/plan.md`, `.factory/retrospectives/2026-12-25-i0129.md`
- Grounding or prior evidence: the retrospective, proposals P1 and P2.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J003, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0130-j005-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0130-j005-a001`, integrated into `initiative/I0130`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
