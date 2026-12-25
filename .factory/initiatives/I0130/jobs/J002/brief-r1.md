# Job brief

## Identity and authorization

- Job ID and brief revision: I0130 J002, r1
- Source issue or request: `.factory/initiatives/I0130/plan.md`, J002, and issue #116.
- Trusted authorization reference: the plan Decisions of 2026-12-25.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0130-j002-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator implements this job itself, because it measured the rule, and owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd for the rule, isswf-writing for the guides.
- Coordinator-assigned ID; do not reuse it: I0130-J002-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the consumer list of a review searches the names that a change declares, in any language, and never a word of the language.
- Why this work is needed: `DECLARATION` in `tools/isswf-handoff-core.mjs` knows some words of some languages. For `const val LIMIT` it gives `val`, for `enum class Mode` it gives `class`, and for `internal class Parser` it gives nothing. The reviewer then gets the users of a keyword, or no list and no notice (issue #116).
- Size: M.
- Indicative time: unknown; no finished job of this size has a recorded run.

## Scope and acceptance

- Impact map:
  - `changedSymbols` and `DECLARATION` (`tools/isswf-handoff-core.mjs:327`, `:341`): the names. `tests/isswf-handoff.mjs:49` calls it with the diff alone, and that call must keep its answers.
  - `consumersBlock` (`tools/isswf-handoff-core.mjs:375`) and `buildEnvelope` (`:410`): the list and what the envelope says of it.
  - `findConsumers` (`tools/isswf-handoff.mjs:469`): it returns no block when there is no symbol or no consumer, which are the cases to report. `writeHandoff` (`:544`) writes the file and the prompt line.
  - Readers of `envelope.consumers`: `handoffFiles` in `tools/isswf-dispatch-core.mjs:428` reads only `path`. The reviewer reads the rest, with `.agents/roles/references/review.md:46`.
  - Tests: `tests/isswf-handoff.mjs`, `tests/isswf-dispatch-read-rules.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior:
  - A word that stands before another word in two or more different unindented lines of the files with one extension is a word of the language. The words of `DECLARATION` count as learned from the start. There is no list for a language.
  - The lines come from the candidate commit, in one bounded Git search for each changed extension, and from the diff itself. When the search fails or is too long, the diff alone answers.
  - A line whose leading word mostly starts lines that several files repeat, as an import does, declares nothing. A declaration that two files repeat keeps its name.
  - When two or more words can be the name, no name is guessed.
  - The names of `DECLARATION` come first in the list, so the limits cannot drop a name that is right today for a derived one.
  - `unnamed` in the block and in `envelope.consumers` lists the changed code files with changed lines and no name, at most 20, and `truncated` says when there are more. A binary file is not in it. A block is written when it has a consumer or an unnamed file.
- Explicit exclusions: a declaration that is indented, such as a method in a Java class, stays out, as today. The alias of a C `typedef` can stay out. The limits of the list and the Codegraph and Git searches do not change.

- Acceptance criteria:
  1. `const val LIMIT = 5`, `private val timeout = 5`, `internal class Parser`, `data class Item(val id: Int)`, `fun render() = Unit` and `enum class Mode { ON, OFF }` give `LIMIT`, `timeout`, `Parser`, `Item`, `render` and `Mode`, and no other word.
  2. Small examples of Java, Go, Rust, Swift, C#, Python, Ruby, PHP, Lua and C give their names or report the file, and never a word of the language.
  3. The existing cases of `changedSymbols` keep their answers, also with more names than the limit.
  4. A changed code file with no name is in `unnamed`, in the file and in the envelope, and the reviewer's guidance says what to do with it. A changed image is not.
  5. It works in a project of another kind, with a case in `tests/isswf-foreign-projects.mjs`.
  6. The guides in both languages and the changelog have it, with its limits.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-handoff.mjs .`
  - `node tests/isswf-dispatch-read-rules.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: the existing scripts above gain cases.
  - Build: a new module, when one is made, needs its entry in the package lists.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: `DECLARATION` and the learned words use one source for the words.
- Selected methods and required evidence:
  - isswf-tdd: a failing test commit before the code, with the observed failure.
  - isswf-writing: the changed sentences stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the guides change.
  - isswf-interview: not selected: the operator accepted the generic solution (Decisions 2026-12-25).
  - researcher: not selected: the coordinator measured the rule on local sources.
  - planner: not selected: one job in two files.
  - design principles: selected: a field is added to the handoff that the reviewer reads.
  - execution principles: not selected: no retry, migration or parallel ownership.
  - verification principles: selected: a defect, with negative cases for imports, calls, keywords and doubt.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the rule is a pure function with cheap tests.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: one bounded Git search for each extension.
  - isswf-observability: not selected: it adds no signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/verification-principles.md`: criteria 1 to 4. `.agents/roles/references/design-principles.md`: the new field. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the changed code.
- Required-resource consumption evidence: the attempt's entry for the selected skills and the references.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a declaration that gives a keyword, a name that is right today and is lost, and a reader that fails on a block without consumers.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): b366dbf7f4e5b6021737987001af8714959e6cb3
- Referenced input paths: `.factory/initiatives/I0130/plan.md`
- Grounding or prior evidence: the measurements in the plan Decisions of 2026-12-25. No local sources of Go, Rust, Java, Swift or C# exist, so those languages have only written examples.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0130-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0130-j002-a001`, integrated into `initiative/I0130`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-25.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
