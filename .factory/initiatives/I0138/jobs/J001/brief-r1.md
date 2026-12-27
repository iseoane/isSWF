# Job brief

## Identity and authorization

- Job ID and brief revision: I0138 J001, r1
- Source issue or request: https://github.com/iseoane/isSWF/issues/132 and `.factory/initiatives/I0138/plan.md`, J001.
- Trusted authorization reference: the plan Decisions 2026-12-27, which start I0138.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0138-j001-a001` in its worktree; one live review on the subscription for acceptance 8.
- Operation ownership: coordinator inline, because the coordinator already read the evidence tools and all their consumers for the triage, and a worker would have to read them again; it also owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0138-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` and current.

## Objective

- Observable outcome: a reviewer with bound evidence calls `search` with a text and gets the files whose path holds it and the lines that hold it, at the base or the candidate.
- Why this work is needed: today the reviewer can read a file only when it knows its path. In 49 reviews of one project, 97 `Read` calls named files that do not exist and 14 reviews said that they could not search, so they left claims unchecked.
- Size: M. It changes the launch and the guards of read-only roles together with the host profiles, so it has three correction cycles.
- Indicative time: unknown; no source was read for it.

## Scope and acceptance

- Impact map:
  - `tools/git-evidence.mjs:105`: `runGit` throws on any exit code that is not 0, and `git grep` exits 1 without matches; `:238`: `validateContentBinding`, reused; `:250`: `content`; `:475` and `:520`: the arguments of the command and the operation of a refusal.
  - `tools/git-evidence-invoke.mjs:8`, `:53`, `:86`, `:135`, `:168`: binding namespaces, argument check, specifications, provenance and the result, whose successful branch assumes patch or file bytes.
  - `tools/git-evidence-mcp.mjs:25` and `:41`: the server of Claude, Codex and OpenCode. `tools/git-evidence-pi-extension.mjs`: the tools of Pi.
  - `tools/isswf-dispatch-core.mjs:256`: `EVIDENCE_TOOLS` feeds the notices, the approvals of Claude and the tool lists of Pi (`:735`), OpenCode and Codex (`:104`).
  - `tools/isswf-codex-guard-hook.mjs:14` and `tools/isswf-opencode-guard-hook.mjs:22`: their own lists of allowed evidence tools.
  - `.agents/hosts/pi/agents/isswf-reviewer.md:4`, `isswf-researcher.md:4` and `isswf-planner.md:4`: the tools of each Pi profile.
  - `tools/isswf-run-waste-core.mjs:52`: recognizes the argument errors of the evidence tools by name.
  - `tools/isswf-handoff.mjs:501`: `findConsumers` runs its own `git grep`; it reads other fields with other limits and does not change.
  - Statements: `.agents/hosts/bound-review-evidence.md` ("It lists and searches nothing", three namespaces), `.agents/hosts/claude-code.md:56` and `:61`, `codex-child.md:18`, `opencode-child.md:18`, `pi.md:45`, `.agents/roles/references/review.md:46`, `.agents/roles/planner.md:13`, `.agents/roles/researcher.md:21`, and `dispatch.md`, `review.md` and `installation.md` under `docs/en/` and `docs/es/`.
  - Tests: `tests/git-content.mjs`, `tests/git-evidence-mcp.mjs`, `tests/git-evidence-pi.mjs`, `tests/host-portability.mjs:518`, `tests/isswf-command-guard.mjs:1464` and `:1783`, `tests/isswf-dispatch.mjs`, `tests/isswf-run-waste.mjs`, `tests/isswf-foreign-projects.mjs:733`.
- Included paths or behavior: the files above, `tooling/quality/stale-statements.json`, the spawn budgets if a count changes, and `CHANGELOG.md`.
- Explicit exclusions: no regular expression, word match or case option for lines; no list of all paths in the handoff; no `search` for an unbound review (a patch over 192,000 bytes); no change of the binding, the consumer list or the launch limits; no release.
- Other projects: the tool reads Git objects, so language, CI and layout do not matter. `tests/isswf-foreign-projects.mjs` gains a search in a project of another kind.

- Acceptance criteria:
  1. `search` takes a `slot` (`base` or `candidate`), a fixed `text` and an optional `path` (a file or folder). It returns the files whose path holds the text, without regard to case, and the lines that hold it exactly.
  2. A search without results is `status: ok` with none. A path that the commit does not have is `status: absent`. A timeout, an oversized Git output or any other Git error is an error, never an empty result.
  3. The result has at most 40 lines, 3 per file, 200 characters per line, 30 file names and about 12,000 bytes of entries. It says how many files matched, which files have more lines and how many files and names are not shown.
  4. Without `path`, records under `.isswf/initiatives` and `.factory/initiatives` are left out and the result says so; `path` reaches them.
  5. The result depends only on the bound commit: `.gitattributes`, the working tree and local `grep.*`, color or submodule settings do not change it. A file with non-ASCII characters in its name or text is found.
  6. An empty or one-character text, a control character, a text over 200 bytes, an invalid path, slot or extra argument is refused with a reason.
  7. The bound reviewers of Claude Code, Pi, Codex and OpenCode have the tool and an unbound launch does not. No other tool becomes available.
  8. A live bound Claude review, launched from the job's worktree, calls `search` and gets `status: ok`.
  9. `references/review.md` tells the reviewer to search before it guesses a path, and to state the limit only when the tool is missing or its result was cut. The guides describe the tool and its limits in English and Spanish.
- Checks and expected evidence: all exit 0.
  - `node tests/git-content.mjs .`
  - `node tests/git-evidence.mjs .`
  - `node tests/git-evidence-mcp.mjs .`
  - `node tests/git-evidence-pi.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/isswf-command-guard.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-run-waste.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1 to 6 in `tests/git-content.mjs` and `tests/git-evidence-mcp.mjs`; criterion 7 in the dispatch, guard and portability tests; criterion 8 is a live run.
  - Build: no new module.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: `findConsumers` also calls `git grep`, for other fields and limits; a shared helper would join two contracts that change for different reasons.
- Selected methods and required evidence:
  - isswf-tdd: a commit with the failing tests of the operation before the change.
  - isswf-writing: the tool description and the reviewer's rule say when to use it and what a cut result means.
- Methodology considered:
  - isswf-writing: selected: guides and agent instructions change.
  - isswf-interview: not selected: the operator discussed the alternatives, their cost and the limits, and chose this one (Decisions 2026-12-27).
  - researcher: not selected: the behavior of `git grep` was observed in a probe repository.
  - planner: not selected: one operation in one job, and the coordinator already holds its impact map.
  - design principles: selected: a tool contract gains an operation.
  - execution principles: not selected: a read-only call without shared state.
  - verification principles: not selected: the tests and one live run cover the acceptance.
  - isswf-debug: not selected: there is no defect to diagnose.
  - isswf-tdd: selected: the command line of the evidence tools is a cheap seam.
  - isswf-e2e: not selected: one live run is enough and no suite changes.
  - isswf-security: not selected: the tool reaches the files that `content` already reads, with a fixed text and the same binding; the review checks that boundary.
  - isswf-performance: not selected: the size and time limits are acceptance; the effect on cost is measured later.
  - isswf-observability: not selected: no new signal.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: tests cover criteria 1 to 7; the evidence boundary and the meaning of the texts need judgment.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 275cd275a8f0d65b1ba2cb043e138ce36f6dfc53
- Referenced input paths: `.factory/initiatives/I0138/plan.md`
- Grounding or prior evidence: issue #132 and the baseline in the plan Decisions. Probe with Git 2.56.1: `git grep -n -z` prints `<commit>:<path>NUL<line>NUL<text>`; with `-I`, a file that `.gitattributes` marks `-diff` is not searched and nothing says so, and `-a` finds it; a path that does not exist also exits 1.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0138-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and the attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: not applicable: the coordinator implements it inline.
- Checkpoint cadence or stopping point: the failing tests, the change, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0138-j001-a001`, integrated into `initiative/I0138`.
- Finite cumulative actor/correction-call and cost limits: no worker call, one live probe, 4 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-27.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
