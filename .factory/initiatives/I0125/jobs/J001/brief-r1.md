# Job brief

## Identity and authorization

- Job ID and brief revision: I0125 J001, r1
- Source issue or request: `.factory/initiatives/I0125/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-22, which quote the operator's start of the whole of I0125 ("Dale!") and the approval of three exact sentences in the reserved release skill and procedure ("Aprobar las tres"). Nothing else in those two files is approved.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0125-j001-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0125-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main`.

## Objective

- Observable outcome: the texts that still describe the retired delegation route, or misstate what a reviewer can read, match the code.
- Why this work is needed: both hosts delegate only through `isswf dispatch`, and four reviews (I0122 J003 V002, I0123 J001 V001, J002 V001 and J003 V001) lost effort on a candidate worktree that the prompt named and the launch could not read.
- Size: S, wording corrections in about a dozen files and one line added to the generated review task.
- Indicative time: about 10 minutes, a guide and not a limit. Source: 19 finished first attempts of S jobs from I0114 to I0123, median 10.2 minutes, range 4.6 to 28.3 (the measurement is described in `.factory/initiatives/I0124/jobs/J002/brief-r1.md`).

## Scope and acceptance

- Impact map: read at the target base.
  - `.agents/skills/isswf-setup/SKILL.md:130`, "its native delegation capability".
  - Line 6 of `skills/isswf-debug/SKILL.md`, `skills/isswf-e2e/SKILL.md`, `skills/isswf-retrospective/SKILL.md`, `skills/isswf-review/SKILL.md` and `skills/isswf-tdd/SKILL.md`, "native delegation or publication".
  - `tools/git-evidence-mcp.mjs:10`, "an Agent-tool reviewer is never bound". A direct Agent dispatch to a role is refused by `guardDispatch` in `tools/isswf-dispatch-guard-core.mjs`.
  - `tests/git-evidence-mcp.mjs:371`, `:375`, `:379`, `:382` and `:395` read that message; the two `doesNotMatch` assertions would pass for any text once the message changes.
  - `.agents/hosts/pi.md:47`, "changed paths plus `REVIEW.md` and the brief". `tools/git-evidence-bindings.mjs`, from the `BRIEF_PATH.test(task)` line on, also adds the files of the brief's `Referenced input paths` and `Impact map` fields that exist at the base or the candidate, up to `MAX_CONTENT_PATHS`.
  - `tools/isswf-review-prepare.mjs:748` adds `candidate-worktree: <path>` to the prompt lines, and `reviewTask` in the same file writes the report rules of the task. `tests/isswf-review-prepare.mjs:432` pins the prompt line.
  - `.agents/skills/isswf-handoff/SKILL.md:18`, `docs/en/operations.md:382` and `docs/es/operations.md:382` describe `--worktree` as the checkout the reviewer reads.
  - `.claude/skills/project-release/SKILL.md:47` and `.claude/skills/project-release/references/procedure.md:14` and `:24`.
  - `tooling/quality/stale-statements.json` and its test `tests/stale-statements.mjs`, which searches packaged text and the project-only skills.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: the two test files above; the meaning of the prose is judged by the review.
  - Build: none.
  - Dead code: the job tier runs Knip; no export is added.
  - Duplicated logic: none; the added sentence lives once, in `reviewTask`.
- Included paths or behavior:
  1. The setup skill and the five wrappers name delegation through `isswf dispatch`. The wrappers still say that they grant no installation, provider call, delegation or publication.
  2. The unbound message says that the review was launched without bound evidence, and still tells the reviewer to review the exact diff supplied in the review handoff. The two `doesNotMatch` assertions reject the new message's own words.
  3. `.agents/hosts/pi.md` lists every readable file as the code builds the list, the limit included.
  4. When a worktree is given, the review task says what it is for: the preparation ran the checks there; a reviewer with bound evidence tools reads candidate files through them, and a refused read of the worktree is not a defect of the candidate. The prompt line itself does not change. The handoff skill and both operations guides stop promising that every reviewer reads files there. A test checks that the sentence is present with a worktree and absent without one.
  5. Release files, exactly these three replacements and nothing else:
     - "any native delegation in step 2" becomes "any delegation through `isswf dispatch` in step 2".
     - "before native delegation" becomes "before delegating through `isswf dispatch`".
     - "Host discovery, synthetic native delegation and source-isolation tests run separately" becomes "Host discovery, `isswf dispatch` launcher and source-isolation tests run separately".
  6. Each retired phrase goes to `tooling/quality/stale-statements.json`, with a phrase that matches no valid current text.
- Explicit exclusions: the launch permissions of a reviewer, the binding code, guards, CI, any other text of the release files, and the binding text of "Branch guard" and "Record location guard" (J002). Another outdated statement found on the way is reported, not changed.
- Acceptance criteria:
  1. Points 1 to 6 hold, and the English and Spanish guides say the same.
  2. The stale-statement test fails with the new phrases before the corrections and passes after them.
  3. No permission, limit, gate or release step changes.
- Checks and expected evidence: all exit 0.
  - `node tests/stale-statements.mjs .`
  - `node tests/git-evidence-mcp.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/skill-wrapper-descriptions.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/stale-statements.mjs .`: a commit that only adds the phrases fails, and the commit that corrects the texts passes. The other corrections of prose have no honest RED; the attempt says so.
  - isswf-writing: agent instructions are direct and state each rule once; the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes agent instructions and guides.
  - isswf-interview: not selected: the operator accepted the outcome and started the job (Decisions 2026-12-22).
  - researcher: not selected: the facts come from the repository and its history.
  - planner: not selected: one S job.
  - design principles: not selected: no contract or boundary changes.
  - execution principles: not selected: no parallel ownership, retries or migrations.
  - verification principles: not selected: no defect or multi-phase change.
  - isswf-debug: not selected: no unknown cause.
  - isswf-tdd: selected: the stale-statement list gives a cheap RED.
  - isswf-e2e: not selected: no critical user journey changes.
  - isswf-security: not selected: no trust boundary changes.
  - isswf-performance: not selected: no slowness.
  - isswf-observability: not selected: no instrumentation.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the two tools.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the texts change, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review judges the meaning of the prose and compares the three release sentences word by word.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 7cf65eab975c4f36935234989317038d36f2b5f8
- Referenced input paths: `.factory/initiatives/I0125/plan.md`, `.agents/hosts/claude-code.md`, `tools/git-evidence-bindings.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tests/stale-statements.mjs`, `.github/workflows/quality.yml`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0125-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0125/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0125-j001-a001`, integrated into `initiative/I0125`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-22.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
