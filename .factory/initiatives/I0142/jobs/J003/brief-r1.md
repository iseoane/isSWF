# Job brief

## Identity and authorization

- Job ID and brief revision: I0142 J003, r1
- Source issue or request: `.factory/initiatives/I0142/plan.md`, J003 and proposal P3.
- Trusted authorization reference: the plan Decisions 2026-12-28, P2 and P3, "A".
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0142-j003-a001` in its worktree. No model call but the review.
- Operation ownership: coordinator inline: a few lines of one function that the coordinator already diagnosed. The coordinator also owns the Windows run in CI, the review preparation and the integration. The review is independent.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`; isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0142-J003-r1
- Memory and index: Engram project `isswf`, available. Codegraph: available for the main checkout, not in a worktree.

## Objective

- Observable outcome: of two deliveries at the same time, one gets each message, on Linux and on Windows.
- Why this work is needed: the Windows CI delivered one message twice (run 52302347073) and passed in run 52293654703, so any pull request can fail at random, and a coordinator can read an order of the operator twice.
- Operator sees or pays: yes: a message arrives once on Windows. The operator chose it.
- Size: S
- Indicative time: unknown; no finished job of this size was done by the coordinator inline with a recorded time.

## Scope and acceptance

- Impact map:
  - `tools/isswf-director-mailbox-core.mjs`: `claimMessages` claims a message by renaming `<name>.msg` to `<name>.handed`; `countMessages` counts both names. The comments that say the claim is a rename.
  - Consumers of the claim: `tools/isswf-director-mailbox-claude-hook.mjs` and `tools/isswf-director-mailbox-pi-extension.mjs`, which use only its text. Consumer of the count: `tools/isswf-director.mjs`, for `status` and `list`. Nothing else reads or deletes a `.handed` file.
  - Test: `tests/isswf-director-mailbox.mjs`. Text: `CHANGELOG.md`; the guides already say that a message is handed over once.
- Included paths or behavior: the files above.
- Explicit exclusions: the other renames of the repository, which replace a file and are not a claim between two processes; the order, the size limits and the labels of the messages.
- Other projects: the director works on any project; the test uses a project of another kind.
- Acceptance criteria:
  1. The claim is the creation of the `.handed` file, which must not exist, so one delivery wins. The text is read before the claim.
  2. Several hundred messages, each with two deliveries at the same time, are handed over once each.
  3. A `.msg` file that stays beside its `.handed` file, because it could not be removed, is not handed over again and does not count as waiting.
  4. The test prints how many messages the old claim, a rename, hands over twice on that platform. It is a control and not an assertion. If it is 0 on Windows, the cause stays reported as not proven.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director-mailbox.mjs .`
  - `node tests/isswf-director.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criterion 3 fails on any platform before the change; criterion 2 can fail only on Windows before it.
  - Build: no package change.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: none.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing cases before the change.
- Methodology considered:
  - isswf-writing: not selected: one entry of the changelog.
  - isswf-interview: not selected: the operator decided P3 and no question is open.
  - researcher: not selected: the control on Windows answers the open fact.
  - planner: not selected: one small change.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: selected: two processes claim the same message.
  - verification principles: not selected: the race and its control are in the acceptance.
  - isswf-debug: not selected: one probable cause, and the control tests it.
  - isswf-tdd: selected: criterion 3 is a cheap case that fails before the change.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: no access changes.
  - isswf-performance: not selected: no time is at stake.
  - isswf-observability: not selected: it adds no signal of a running system.
  - isswf-handoff: not selected: the coordinator prepares the review with its command.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/execution-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the job changes how a message is claimed between processes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry; read-only, the exact candidate, with the handoff from the review preparation command.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0eb3d58769a219886232770d2796e74ab129180b
- Referenced input paths: `.factory/initiatives/I0142/plan.md`
- Grounding or prior evidence: the paths above were read at the base, which is the initiative branch with J001, J002 and the merge of `main`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J002, merged into the initiative branch.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0142-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and, as the writer, the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the writer, which is the coordinator; `isswf-reviewer` on `claude` by its selection entry: `opus` medium.
- Checkpoint cadence or stopping point: the failing cases, the change, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0142-j003-a001`, integrated into `initiative/I0142`. The coordinator also pushes the candidate to a `ci/` branch to run it on Windows.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 3 correction cycles; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
