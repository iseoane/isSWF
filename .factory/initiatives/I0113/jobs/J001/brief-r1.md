# Job brief

## Identity and authorization

- Job ID and brief revision: I0113 J001, r1
- Source issue or request: `.factory/initiatives/I0113/plan.md`, J001; retrospective `.factory/retrospectives/2026-12-19-i0108.md`, finding F1 and proposal P-A.
- Trusted authorization reference: the operator started I0113 on 2026-12-19 in conversation ("Ok", one job at a time after I0112 merges; then "No, empieza I0113"), recorded in the I0113 plan Decisions.
- Request mode: started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0113-j001-a001` in its worktree only. No package installs from the network, no live model dispatches, no push.
  - Coordinator: merge into `initiative/I0113` after a passing review and a job-tier stamp.
- Operation ownership: `isswf-worker` on `claude` (selection-file default, Sonnet medium, size S) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0113-J001-r1
- Memory and index: Engram project `isswf`. Codegraph available: yes. It indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`. No skill is selected.

## Objective

- Observable outcome: when a read-only role starts on Claude, it is told only the tools it can actually call. Reviewers and researchers stop planning searches with Grep and Glob that the launch then does not give them.
- Why this work is needed: about 19 of the 48 frictions recorded in I0108, across about 18 jobs, say "Grep not available though the launch lists it". The I0108 retrospective analyst hit the same mismatch. Reviewers fell back to slower or narrower reads.
- Objective (plan): Claude agent profiles name only tools the launch gives the agent, so reviewers and researchers stop planning around Grep and Glob they do not have.
- Size: S, agent profiles and a test.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - `.agents/hosts/claude/agents/isswf-reviewer.md`, `isswf-researcher.md` and `isswf-planner.md`.
    - Their `tools:` lines name `Read, Grep, Glob`, and the researcher and planner lines also name codegraph and engram tools.
    - The dispatch appends each profile to the system prompt (`profileDelivery: 'append-system-prompt'`, `tools/isswf-dispatch-core.mjs` line 24).
  - `tools/isswf-dispatch-core.mjs`: the Claude read-only mechanism `acpx-mode-deny` (line 507 and after, `--deny-all`), the evidence tools (`CLAUDE_EVIDENCE_TOOLS`) and the `--allowed-tools` rules (lines 165 to 236 and 913). Read these first to decide which tools a Claude read-only launch really exposes.
  - Decide, from the dispatch code, between two fixes:
    - (a) Remove the names the launch does not expose from the profiles, and reword any profile instruction that tells the agent to use them.
    - (b) Make the launch expose Grep and Glob as read-only tools.
    - The attempt record states the choice and the code that supports it.
    - Choice (b) must add only read-only tools. It must keep `--deny-all` for every write, and it must not widen a read-only role's file access beyond its current Read rules (for example the bound handoff and factory `.agents/` reads).
  - `.agents/hosts/claude/agents/isswf-worker.md`: check it the same way. The worker launch is not read-only, so change it only if a name is not exposed.
  - Pi: check `.agents/hosts/pi/agents/*.md` (`tools:` lines such as `read, grep, find, ls, isswf_git_*`) against what the Pi launch gives each role (`pi-profile-settings`, the generated settings and the `tools` list read at line 414). Fix a mismatch only if one exists, and record the result either way.
  - A test, new or in an existing dispatch or profile test, that fails when a Claude or Pi role profile names a tool outside the set its launch exposes for that role. Record that set once, in the test or next to the dispatch code, and read the profiles from disk.
  - If you add a test file, register it as the repository requires: a `.factory/verification.json` row and a CI step, so that `node tests/verification-ci-coverage.mjs .` and the unrun-tests check in `node tools/check-quality.mjs` pass. Refresh any derivedFrom hash that goes stale.
- Explicit exclusions:
  - No change to the reviewer's Read rules, content bindings or handoff (I0113 J002 handles the rubric).
  - No change to the dispatch guard, the selection file or model choices.
  - No new dependencies, and no live dispatch.
- Acceptance criteria:
  1. Every `tools:` name in the four Claude profiles and the four Pi profiles is a tool that the role's launch exposes on that host. The attempt record cites, for each read-only role, the code lines that set its tools.
  2. The new test fails on a profile copy that names a tool outside the recorded set, for example a Claude reviewer profile with `Grep` under fix (a). Show this in the test or in the attempt record.
  3. If fix (b) is chosen, the existing dispatch tests still show that writes are refused for read-only roles, and a test shows the added tools in the launch arguments.
  4. `node tools/check-quality.mjs` passes on Linux, with no model calls.
- Impact map: at base 0df9cec99a148019b5f966d8905d46e6948a6ad7.
  - Consumers of the change:
    - Claude read-only launches by `tools/isswf-dispatch-core.mjs` `runDispatch` (profile appended to the system prompt).
    - Pi launches (profile delivered in the task, settings from `pi-profile-settings`).
    - The plugin's Claude agents under `agents/`, if they copy or link the profiles (check `agents/` and `.claude-plugin/`).
    - `tests/isswf-dispatch.mjs`, which builds Claude and Pi launches with a stand-in agent.
  - Existing guards and checks:
    - `tests/isswf-dispatch.mjs`, especially the read-only and evidence-tool cases.
    - The dispatch guard (`tools/isswf-dispatch-guard-core.mjs`), which reads agent names.
    - `tests/verification-ci-coverage.mjs`.
    - Packaging tests that list the profile files (grep `hosts/claude/agents` in `tests/`).
  - Reusable helpers and contracts: the profile parser near line 414 of `tools/isswf-dispatch-core.mjs` (`tools: list('tools')`). Reuse it in the test instead of a second parser.
  - Tests: `tests/isswf-dispatch.mjs`, and the packaging and discovery tests that name the profile files.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no lint gap in the touched files.
  - Tests: the dispatch tests cover launches. This job adds the profile tool-set check.
  - Build: no build step.
  - Dead code: Knip runs in CI. Keep new exports used.
  - Duplicated logic: reuse the existing profile parser.
- Reading map: the paths of the impact map, `.agents/hosts/claude-code-child.md`, the retrospective record F1 and P-A, and Engram project `isswf`.
- Checks and expected evidence:
  - `node tests/isswf-dispatch.mjs .`, plus the new or changed test and any packaging test that lists profiles.
  - `node tests/verification-ci-coverage.mjs .` and `node tooling/quality/check-docs.mjs`.
  - `node tools/check-quality.mjs`. Record its wall-clock time.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: Profile wording is a few lines.
  - isswf-interview: not selected: The proposal was accepted with a clear outcome.
  - researcher: not selected: The friction counts are in the retrospective.
  - planner: not selected: One mismatch with two named fixes.
  - design principles: not selected: The trigger does not apply.
  - execution principles: not selected: The trigger does not apply.
  - verification principles: selected: The new test must read the profiles that ship and the tool set that the launch really uses, so that a future profile edit cannot drift again.
  - isswf-debug: not selected: The cause (profile text against launch tools) is known.
  - isswf-tdd: not selected: The profile check is written with the change and shown failing on a mutated copy.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: not selected: the read-only boundary is a trust boundary, so fix (b) is constrained above (read-only tools only, `--deny-all` kept, no wider file access), and the review checks it.
  - isswf-performance: not selected: The trigger does not apply.
  - isswf-observability: not selected: The trigger does not apply.
  - isswf-handoff: not selected: The trigger does not apply.
- Required engineering references: `.agents/roles/references/verification-principles.md`.

## Independent review

- Required: yes. The profiles are person-only paths, so the mechanical merge-risk floor is high.
- Criteria: Spec: the acceptance above. Standards: project standards. If fix (b) is chosen, check the read-only boundary as well.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus low; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 0df9cec99a148019b5f966d8905d46e6948a6ad7
- Referenced input paths: `.factory/initiatives/I0113/plan.md` and `.factory/retrospectives/2026-12-19-i0108.md`.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0113-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker writes the attempt record at `.factory/initiatives/I0113/jobs/J001/A001.md` before it ends its turn.
