# Job brief

## Identity and authorization

- Job ID and brief revision: I0128 J004, r1
- Source issue or request: `.factory/initiatives/I0128/plan.md`, J004; the operator's message quoted in its Decisions of 2026-12-24.
- Trusted authorization reference: the plan Decisions of 2026-12-24, which quote the operator's message about the pane and add J004.
- Request mode: started; first attempt. The coordinator drafted the change while the review of J003 ran and moved it to the target base below.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0128-j004-a001` in its worktree only: no package installs, network or model calls.
- Operation ownership: the coordinator edits, commits and integrates. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0128-J004-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the director pane shows the director's runs first, then the running agents, then the projects with their initiatives. A Claude run whose record is over 4 MiB shows how it ended.
- Why this work is needed: the operator asked for that order and did not understand a row `stream-too-large-for-pane`, shown for a run that had ended well.
- Size and split: S, the drawing order of one pane and one bounded read, whole.
- Indicative time: about 20 minutes, a guide and not a limit. Source: the coordinator's estimate from the size; no median for this kind of job was measured.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-director-pane-core.mjs`: `readRun` (the reason `stream-too-large-for-pane`), `directorLines`, `directorView`, `directorWidgetLines`.
  - `hooks/register.tsx`: `readDirectorView` and the drawing of the pane; `LABELS`.
  - Consumers of the shared order: `tools/isswf-initiatives-pi-extension.mjs`, unchanged.
  - Tests: `hooks/register.test.tsx`, `tests/isswf-director.mjs`, `tests/isswf-initiatives-pi.mjs`.
  - Text: `docs/en/installation.md`, `docs/es/installation.md`, `CHANGELOG.md`.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the three files above cover the order and the reason; the order cases change.
  - Build: none.
  - Dead code: none expected; the job tier runs Knip.
  - Duplicated logic: the end of the stream is read with the spawned tail that live agents already use.
- Included paths or behavior:
  - Both hosts use one order: runs, agents, projects.
  - The Claude Code pane reads the end of a Claude stream over the host's 4 MiB read limit with a spawned tail of 1 MiB, and with one of 64 KiB when the host cuts the output of the first. The partial first line is dropped.
  - When that read fails, or holds no whole line, and for a Pi stream over the limit, the row says in the session's language that the record is too large to read there.
- Explicit exclusions: the limits themselves, how Pi reads its streams, the state `finished` of a run that waits for background work (a plan proposal), and the initiatives pane.

- Acceptance criteria:
  1. The Claude Code pane and the Pi widget draw the runs, then the agents, then the projects, with a test for each.
  2. A finished Claude run over 4 MiB shows as finished in the Claude Code pane, without a call to the host's whole-file read for it.
  3. When the long read fails, the state stays unknown, with its reason in plain words in English and Spanish.
  4. With the pane option off, no file is read, no process starts and nothing is registered.
  5. The guides in both languages and the changelog say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-director.mjs .`
  - `node tests/isswf-initiatives-pi.mjs .`
  - `claude plugin test .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`

- Selected methods and required evidence:
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: guides in both languages change.
  - isswf-interview: not selected: the operator stated the order (Decisions 2026-12-24).
  - researcher: not selected: no external fact is needed.
  - planner: not selected: one job whose change is known.
  - design principles: not selected: no contract between modules changes; one optional read is added.
  - execution principles: not selected: no parallel ownership; the shorter second read is one bounded fallback.
  - verification principles: not selected: the cause of the row is known.
  - isswf-debug: not selected: the cause is known.
  - isswf-tdd: not selected: the change was drafted before this brief, so no honest RED commit exists; the tests are in the same change.
  - isswf-e2e: not selected: the operator looks at the pane.
  - isswf-security: not selected: the pane reads the same file as before, with a command it already starts.
  - isswf-performance: not selected: one bounded read for each changed stream, kept in the existing cache.
  - isswf-observability: not selected: a pane that only reads records.
  - isswf-handoff: not selected: the coordinator prepares its review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the pane.
- Required-resource consumption evidence: the attempt's entry for the selected skill and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): d7e3eab77ebf8a3d86928e867bf5253d74f873bd
- Referenced input paths: `.factory/initiatives/I0128/plan.md`
- Grounding or prior evidence: the impact map, and the run of the screenshot, whose record held a normal end and 4.35 MB.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: I0128 J003, integrated.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0128-j004-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan, this brief and `.factory/initiatives/I0128/jobs/J004/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: none for the implementation, which the coordinator does; the `isswf-reviewer` entry for `claude` in `.factory/dispatch-selection.json` for the review.
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0128-j004-a001`, integrated into `initiative/I0128`.
- Finite cumulative actor/correction-call and cost limits: no worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-24.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
