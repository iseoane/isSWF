# Job brief

## Identity and authorization

- Job ID and brief revision: I0128 J003, r1
- Source issue or request: `.factory/initiatives/I0128/plan.md`, J003; P2 of `.factory/retrospectives/2026-12-24-v1141-and-director-pane.md`.
- Trusted authorization reference: the plan Decisions of 2026-12-24, which quote the operator's answer and approve what a bound reviewer may read, with its independent security review.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0128-j003-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd, isswf-security.
- Coordinator-assigned ID; do not reuse it: I0128-J003-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: a reviewer with bound evidence can read any regular file tracked at the bound base or candidate commit, on every host that gets the evidence tools.
- Why this work is needed: 11 of 37 review records of I0127 and two later reviews report a refused read of a file that the change depends on. Four retrospectives reported the same.
- Size: M, an access boundary that the hosts share, although the code gets smaller.
- Indicative time: about 20 minutes, a guide and not a limit. Source: the coordinator's estimate from the size; no median for this kind of job was measured.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/git-evidence.mjs`: `contentPath` (path syntax), `validateContentBinding` (the `paths` list, 1 to 64 entries and 8,192 bytes) and `content` (the `content-path-not-allowed` refusal, then the tree entry, its type and the limits).
  - `tools/git-evidence-bindings.mjs`: `reviewBindings` collects the changed paths, `REVIEW.md`, the brief, the files the brief names and the handoff's consumers, and refuses more than 64 with `content-paths-out-of-range`; `briefFieldPaths` and `isBlobAt` exist only for that list.
  - `tools/isswf-dispatch-core.mjs`: the fallback to an unbound launch for `diff-output-limit` and `content-paths-out-of-range`.
  - `tools/git-evidence-mcp.mjs`, `tools/git-evidence-pi-extension.mjs` and `tools/git-evidence-invoke.mjs`: the tool descriptions and a refusal that say "allowlisted".
  - Tests: `tests/git-content.mjs`, `tests/git-evidence-mcp.mjs`, `tests/git-evidence-pi.mjs`, `tests/isswf-dispatch.mjs`.
  - Text: `.agents/hosts/bound-review-evidence.md` ("Content paths and ranges"), `.agents/hosts/claude-code.md`, `.agents/hosts/pi.md`, `.agents/hosts/codex-child.md`, `.agents/hosts/opencode-child.md`, `.agents/skills/isswf-coordinator/references/review-dispatch.md`, `docs/en/dispatch.md`, `docs/es/dispatch.md`, `docs/en/installation.md`, `docs/es/installation.md`, `CHANGELOG.md`, `tooling/quality/stale-statements.json`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the four files above cover the list, its order, its cap and its refusals; those cases change or go.
  - Build: none.
  - Dead code: the code that only builds the list goes with it; the job tier runs Knip.
  - Duplicated logic: none added.
- Included paths or behavior:
  - The content binding loses `paths`. It binds the repository, the two commits and the limits, as the other two bindings do. A binding that still carries `paths` is refused by its shape, because the same release writes and reads it for one launch.
  - `content` serves a path when it passes the path syntax check and is a regular file (mode 100644 or 100755) in the tree of the selected bound commit.
  - A review with many changed files keeps its bound evidence. Only the size of the patch can make it unbound.
- Explicit exclusions: the identity and diff tools, the size and time limits, ranges, the approved reads of handoff files and of the factory's directories, the handoff's consumers list, which stays as a reading aid, and any listing or search tool.

- Acceptance criteria:
  1. A tracked file that the change does not touch and that neither the brief nor the handoff names is served at `base` and at `candidate`, through the CLI, the MCP server and the Pi extension.
  2. These stay refused or absent, each with a test: a commit other than the two bound ones, an untracked or ignored file, a file that exists only in the working tree or only in the other commit, a symbolic link, a submodule, a directory, an absolute, drive, UNC, backslash or traversal path, a path into `.git`, and pathspec magic.
  3. The content comes from the bound commit and never from the working tree: a test changes the file on disk after the commit.
  4. The limits stay: 65,536 raw bytes, ranges, the response caps and the deadline.
  5. A review with more than 64 changed files, inside the patch limit, is launched bound. `content-paths-out-of-range` no longer exists in code or current guides.
  6. The code that only served the list is removed, not left unused.
  7. The tool descriptions, host guides and the guides in both languages say the same. The replaced statements are in `tooling/quality/stale-statements.json`.
  8. The tests use a repository that is not this one.
- Checks and expected evidence: all exit 0.
  - `node tests/git-content.mjs .`
  - `node tests/git-evidence-mcp.mjs .`
  - `node tests/git-evidence-pi.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/git-content.mjs .`.
  - isswf-security: a short threat note in the attempt: what a reviewer can read now that it could not before, including a secret that a project committed by mistake, and what still bounds it.
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: guides in both languages and a skill change.
  - isswf-interview: not selected: the operator accepted the proposal with its behavior (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one job whose change is known.
  - design principles: selected: the content binding is a contract.
  - execution principles: not selected: no retry or parallel ownership.
  - verification principles: not selected: no defect with an unknown cause.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: selected: the content tool has a cheap behavioral seam.
  - isswf-e2e: not selected: the first real use is the review after a correction.
  - isswf-security: selected: it widens what a reviewer may read.
  - isswf-performance: not selected: no hot path.
  - isswf-observability: not selected: each call already returns its provenance.
  - isswf-handoff: not selected: the coordinator prepares its review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: the binding shape. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review is also the independent security review of the plan: its reviewer reads isswf-security and looks for any way to read something other than a regular file tracked at one of the two bound commits. Its own launch uses the tools of `main`, not of the candidate.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 2ba56db8f74df3ee17d3c482292312298f15cb60
- Referenced input paths: `.factory/initiatives/I0128/plan.md`, `.factory/retrospectives/2026-12-24-v1141-and-director-pane.md`
- Grounding or prior evidence: the impact map. No host behavior changes: the tools keep their names, arguments and limits.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: I0128 J002, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0128-j003-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0128/jobs/J003/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0128-j003-a001`, integrated into `initiative/I0128`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 4 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
