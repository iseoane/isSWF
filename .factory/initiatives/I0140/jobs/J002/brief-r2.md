# Job brief

## Identity and authorization

- Job ID and brief revision: I0140 J002, r2
- Source issue or request: `docs/en/future-actions.md`, the proposal on the model and effort of the worker, and `.factory/initiatives/I0140/plan.md`, J002.
- Trusted authorization reference: the plan Decisions 2026-12-28, which start I0140, approve the first table and approve the choice in the setup ("Dale! Todo aprobado").
- Request mode: started; correction after V001, with one change of scope. This revision replaces r1: the row `hard` takes the place of `design`, `M` and `L` in the first table, and the findings below are corrected. The rest is as in r1 and is already on the branch.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0140-j002-a001` in its worktree. No push, no model call, no change to `.factory/dispatch-selection.json`.
- Operation ownership: a worker implements it; the coordinator owns Git remote operations, review and integration.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-tdd, isswf-writing.
- Coordinator-assigned ID; do not reuse it: I0140-J002-r2
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes.

## Objective

- Observable outcome: a user chooses in the setup between fixed models, the default, and an automatic choice. In automatic mode `isswf dispatch` starts the worker and the reviewer of a job with the host, model and effort that the approved table gives for the size and kind of that job.
- Why this work is needed: with the same worker and reviewer, 81% of the S jobs and 48% of the M jobs passed their first review (`.factory/initiatives/I0140/results.md`), so one model for every size is too little for some jobs or too much for others. A user with a small subscription needs a use that can be foreseen, so fixed models stay the default.
- Size: M, the selection file, the check before each launch and the setup, on every host.
- Indicative time: unknown; no source was read for it.

## Selection format

`<state>/dispatch-selection.json` keeps `schemaVersion: 1` and `agents`, and gains two optional keys:

```json
{
  "mode": "automatic",
  "automatic": {
    "hard": {
      "isswf-worker": { "host": "claude", "model": "opus", "effort": "medium" },
      "isswf-reviewer": { "host": "codex", "model": "gpt-6.2-sol", "effort": "medium" }
    }
  }
}
```

- `mode` is `fixed` or `automatic`. Without it the file means fixed, so every existing file keeps its meaning.
- A row is `XS`, `S`, `M`, `L` or `hard`. A role is `isswf-worker` or `isswf-reviewer`. An entry has `host`, `model` and `effort`.
- The row of a job is `hard` when its brief says `- Job kind: hard` and the table has that row; otherwise it is the row of its size. A job, role or size without an entry uses the fixed entry of `agents`, as today.
- `mode: fixed` keeps the table in the file and does not use it, so a user can go back and forth.

## Scope and acceptance

- Impact map:
  - `tools/isswf-dispatch-guard-core.mjs:129`: `selectionEntry`, the one reader of the approved selection; `:145` `checkSelection` compares the call with it; `:100` `overrideOf` reads the `Override:` line; `:117` `REVIEWER_AGENTS`.
  - `tools/isswf-dispatch-core.mjs:1310`: `briefSize` reads the size of the brief that a task names; `:1461` to `:1492` choose the entry, apply the override and call the guard; `run.json` and `result.json` are written later in the same function.
  - `tools/isswf-handoff.mjs:94`: `reviewerSelection` gives the model and effort of the review record; `:640` calls it.
  - `tools/isswf-review-prepare.mjs`: passes `--host` and `--selection` on and prints the `dispatch` command with `--agent`.
  - `tools/isswf-flow.mjs:304` and `tools/isswf-flow-core.mjs:328`: list the hosts that select a reviewer and name the next command.
  - `tools/isswf-plan-core.mjs`: `SIZE_LINE` and `jobSize`, the reader of a size. Reuse them.
  - Instructions: `.agents/skills/isswf-setup/SKILL.md`, "Confirm portable factory defaults"; `.agents/skills/isswf-coordinator/SKILL.md`, "Pre-dispatch refusal conditions"; `.agents/skills/isswf-coordinator/references/brief.md`, "Brief contents"; `.factory/templates/job-brief.md:20`; `.agents/hosts/claude-code.md`, "Setup model choices" and "Role and selection"; `.agents/hosts/pi.md`.
  - Guides, each with its Spanish mirror: `docs/en/guards.md:11` and `:47`, `docs/en/dispatch.md:16`, `docs/en/review.md:31`, `docs/en/operations.md`, `docs/en/future-actions.md`, `GLOSSARY.md:102`; and `CHANGELOG.md`.
  - Tests: `tests/isswf-dispatch-guard.mjs`, `tests/isswf-dispatch.mjs`, `tests/isswf-handoff.mjs`, `tests/isswf-review-prepare.mjs`, `tests/isswf-flow.mjs`, `tests/isswf-foreign-projects.mjs`.
- Included paths or behavior: the files above.
- Explicit exclusions: a choice by remaining allowance; a model call that classifies a job; a budget level for all roles (proposal P1); the planner and the researcher, which keep their fixed entries; a later look at the results, which is J003; any change to this repository's own selection file; a release.
- Other projects: the table belongs to each project. Nothing in the code names a model, a host of this repository or a path of it.
- Acceptance criteria:
  1. A file without `mode`, or with `mode: fixed`, starts every role as today, with the same refusals, whether or not it holds a table.
  2. In automatic mode a worker or reviewer of a job with a brief gets the entry of its row, by the rules of "Selection format". A code-only review, a retrospective and the other roles use the fixed entry.
  3. In automatic mode a launch whose `--agent` is not the host of the entry is refused before acpx starts, and the message names the `--agent` to use. An `Override:` line still replaces the model and effort for one call, on the host that the call names, so a used up subscription does not stop the work.
  4. The guard, the launch, the handoff and the review record read the same choice through one function. Preparing a review for another host than the entry's is refused with the host to use, unless the caller names a selection file or the task has an `Override:` line, as today.
  5. `run.json` and `result.json` say whether the choice was fixed, automatic or an override, and in automatic mode the row that gave it.
  6. An unknown `mode`, an automatic mode without a table, or an entry of the table without host, model or effort is refused, and the message names the part that is wrong. It never falls back to the fixed entry.
  7. The setup asks once between the two modes, recommends fixed for a small subscription and says why, shows the first table below for the user to accept or change, and writes only entries that the user approved and the host offers. It says when worker and reviewer would use the same model, and that a second model is less likely to miss the same things.
  8. The brief template and the brief reference have `Job kind:`, with `hard` or `ordinary`, and say when a job is `hard`: its result depends mainly on choosing a data shape, a contract or a boundary, or it changes a guard, a permission or a launch together with a host or platform boundary.
  9. It works on Linux and Windows, and in a project of another kind.
  10. The findings of the first review are corrected:
      - An explicit choice of fixed models writes `"mode": "fixed"`, so a later setup does not ask again.
      - The refusal for a wrong host names options that the refusing command has: `--agent` for the dispatch, `--host` and `--override` for `isswf-review-prepare`, and `--host` for `isswf-handoff review`. It says that staying on a host needs a fixed entry for it. The row of `reviewer-host-differs` in `.agents/skills/isswf-handoff/SKILL.md` agrees.
      - `isswf-handoff review` with a brief that is absent at the checkpoint is refused with `brief-not-found` and not with a raw Git code.
      - The review preparation reads the selection file of the primary checkout, as the launch does, when `--project` is a job worktree and no `--selection` is given. One function finds the primary checkout for both.
      - The Codex and OpenCode paragraphs of `docs/en/dispatch.md` and its mirror say that the entry of `agents` serves fixed mode and the jobs without a row.
      - In `docs/en/guards.md`, "Override", and its mirror, the refusal of a malformed or repeated line is its own sentence, for both modes.
- First table, for the setup: XS, S, M and L use the fixed entries. `hard`: worker `opus` medium on `claude`, and reviewer `gpt-6.2-sol` medium on `codex`. The setup says that in the one measured case `opus` cost about six times a usual `sonnet` worker. Without Codex, or when one model is approved, `hard` has no row and uses the fixed entries. A Pi user gets no table by default, because no comparison exists for it.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-dispatch-guard.mjs .`
  - `node tests/isswf-dispatch.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-flow.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Quality inventory:
  - Lint: the job tier runs lint, types and the format check.
  - Tests: criteria 1, 2, 3 and 6 in the guard and dispatch tests; 4 in the handoff, review and flow tests; 5 in the dispatch test; 9 in the foreign projects test. Criteria 7 and 8 are texts.
  - Build: no new module is expected.
  - Dead code: Knip runs in the job tier.
  - Duplicated logic: the choice has one reader today, and must keep one.
- Selected methods and required evidence:
  - isswf-tdd: a commit with failing tests before the change of the row, and before the changes of the refusal, the absent brief and the primary selection.
  - isswf-writing: the setup text is for a person who decides; the brief text is for an agent.
- Methodology considered:
  - isswf-writing: selected: guides and agent instructions change.
  - isswf-interview: not selected: the operator discussed and approved the choice, the table and its limits (Decisions 2026-12-28).
  - researcher: not selected: J001 read the records and the code was read directly.
  - planner: not selected: one reader changes and its consumers are listed above.
  - design principles: selected: a persisted contract gains two keys.
  - execution principles: not selected: no parallel or repeated operation changes.
  - verification principles: not selected: the tests cover the acceptance.
  - isswf-debug: not selected: no defect.
  - isswf-tdd: selected: the guard and the dispatch have cheap seams.
  - isswf-e2e: not selected: no user interface changes.
  - isswf-security: not selected: the approved file still decides every model; the review checks that no launch goes around it.
  - isswf-performance: not selected: no speed requirement.
  - isswf-observability: not selected: the run record is enough.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/design-principles.md`.
- Required-resource consumption evidence: the attempt's entry for each selected skill and reference.

## Independent review

- Required: yes, combined: the change decides what a launch is allowed to run.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` by its selection entry, because the operator has no Codex (Decisions 2026-12-28), and `sonnet` medium for the comparison; read-only, the exact candidate, with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 2; V001 (pass, with four suggestions) at 2ee4f962f2cda2ba409aa20fccc698fe9aba62b8. A second report by `sonnet` medium on the same candidate gave the two findings on the guides.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this revision.
- Target codebase base (full Git SHA): 15d40becb717ad74ea3811774d2be9524ecdd564
- Referenced input paths: `.factory/initiatives/I0140/plan.md`, `.factory/initiatives/I0140/results.md`
- Grounding or prior evidence: the lines above were read at the base.
- Pending decisions: None.

## Dependencies and ownership

- Dependencies: J001, completed.
- Exclusive writable checkout or worktree: `~/Work/isSWF-worktrees/i0140-j002-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief; the worker owns its attempt record.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` on `claude` by its selection entry: `sonnet` medium.
- Checkpoint cadence or stopping point: failing tests, the choice, the review preparation, the texts, then the attempt record.
- Delivery destination: `origin`, branch `i0140-j002-a001`, integrated into `initiative/I0140`.
- Finite cumulative actor/correction-call and cost limits: two worker calls, the first already used, 4 review rounds and 3 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-28.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
